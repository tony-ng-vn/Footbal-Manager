import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { withBrowser } from '../tools/body-browser.mjs'

const stage = process.argv[2]
if (stage) {
  assert(['trace','dev','dev-narrow','validate','final'].includes(stage))
  await mkdir('artifacts/recovery/placement',{recursive:true})
  await placement(stage)
}
else await withBrowser(async page => {
  page.setDefaultTimeout(8000)
  page.on('pageerror', console.error)
  await page.goto('/movement.html')
  const link = page.locator('a[href="/mujoco.html"]')
  assert.equal(await link.count(), 1)
  const wasm = page.waitForResponse(r => r.headers()['content-type'] === 'application/wasm' && r.ok())
  await link.click()
  const bytes = await (await wasm).body()
  assert(WebAssembly.validate(bytes))
  console.log('WASM bytes', bytes.length)
  const read = () => page.locator('output').innerText()
  const click = id => page.click('#' + id)
  await page.waitForFunction(() => document.querySelector('#toggle')?.textContent === 'Pause')
  await page.waitForFunction(() => parseFloat(document.querySelector('output').innerText) > 0)
  await click('toggle')
  const paused = await read()
  await page.waitForTimeout(150)
  assert.equal(await read(), paused)
  await click('reset')
  const start = await read()
  assert.equal(await page.locator('#policy').inputValue(),'step')
  await page.selectOption('#policy','fixed')
  assert.match(start, /^0.000 s.*8 contacts/)
  await page.screenshot({path:'artifacts/movement/mujoco.png'})
  await click('step')
  const baseline = await read()
  assert.match(baseline, /^0.100 s.*height 0.9695 m/)
  const trial = async () => {
    await click('reset')
    assert.equal(await read(), start)
    await click('push')
    await click('step')
    return read()
  }
  const pushed = await trial()
  console.log({paused,start,baseline,pushed})
  assert.match(baseline, /lateral -?0.0000 m/)
  assert.match(pushed, /lateral 0.0355 m/)
  await page.selectOption('#strength', '50')
  assert.match(await trial(), /lateral 0.0603 m/)
  await page.selectOption('#strength', '30')
  assert.equal(await trial(), pushed)
  await click('toggle')
  await page.waitForFunction(() => parseFloat(document.querySelector('output').innerText) >= 3)
  await click('toggle')
  console.log(await read())
  assert.match(await read(), /height 0.1\d+ m/)
  await page.screenshot({path:'artifacts/movement/mujoco-fall.png'})
  await page.selectOption('#policy','step')
  await trial()
  const balance = () => page.locator('#balance').innerText()
  assert.match(await balance(), /requested: Left/)
  await page.screenshot({path:'artifacts/recovery/lift.png',fullPage:true})
  await click('toggle')
  await page.waitForFunction(() => parseFloat(document.querySelector('output').innerText) >= 5, null, {timeout:20000})
  await click('toggle')
  assert.match(await read(), /height 0.9/)
  assert.match(await page.locator('#result').innerText(), /stable/)
  await page.screenshot({path:'artifacts/recovery/standing.png',fullPage:true})
  await page.selectOption('#direction','-1')
  await page.selectOption('#grip','0.40')
  await trial()
  assert.match(await balance(), /requested: Right/)

  const results = await page.evaluate(async () => {
    const {createPlayer,observeRecovery} = await import('/src/body/browser-recovery.ts')
    const player = await createPlayer()
    const {model,data,feet,step} = player
    const dt = model.opt.timestep
    function run(enabled, grip, lateral, forward, onset) {
      player.reset(enabled,grip)
      for (let i=0; i<Math.round(onset/dt); i++) step()
      const initialLoad = feet.map(f=>f.load)
      if (lateral || forward) player.push(lateral,forward)
      const initial = [...data.qpos,...data.qvel]
      const observer = observeRecovery(player)
      for (let i=0; i<observer.count; i++) observer.advance()
      return {initial,initialLoad,...observer.result}
    }
    function pair(grip,lateral,forward,onset) {
      const fixed = run(false,grip,lateral,forward,onset)
      const step = run(true,grip,lateral,forward,onset)
      if (JSON.stringify(fixed.initial)!==JSON.stringify(step.initial)) throw Error('Starts differ')
      delete fixed.initial
      delete step.initial
      return {grip,lateral,forward,onset,fixed,step}
    }
    const quiet = [.85,.4].map(g=>pair(g,0,0,.326))
    const known = [[24.5,.458],[29.5,.516],[33.5,.694],[35.5,.382],[40.5,.566]]
      .flatMap(([n,t])=>[-1,1].map(s=>pair(.85,s*n,0,t)))
    const repeat = pair(.85,-29.5,0,.516)
    const fresh = []
    for (const grip of [.85,.4]) for (const sign of [-1,1]) {
      for (const [y,x,t] of [[17.3,0,.414],[26.3,0,.622],[31.3,0,.476],
        [38.3,0,.548],[30.3,7.1,.362],[32.3,-8.1,.712]]) {
        fresh.push(pair(grip,sign*y,x,t))
      }
    }
    return {motors:model.nu,quiet,known,repeat,fresh}
  })
  await writeFile('artifacts/recovery/browser.json',JSON.stringify(results,null,2))
  assert.equal(results.motors,27)
  assert.deepEqual(results.repeat,results.known[2])
  for (const {fixed,step} of results.quiet) {
    assert.deepEqual(fixed,step)
    assert.equal(step.state,'stable')
    assert.equal(step.lead,'None')
    assert(step.initialLoad.every(n=>n>350 && n<390))
    assert(step.support.every(f=>f.slip<.001))
  }
  for (const {lateral,fixed,step} of results.known) {
    const n = Math.abs(lateral)
    assert.equal(fixed.state,n===24.5?'stable':'fell')
    assert.equal(step.state,n===40.5?'fell':'stable')
    assert.equal(step.lead,lateral>0?'Left':'Right')
    if (n===29.5) {
      assert(Math.abs(step.peak-10)<.1 && Math.abs(step.rms-14.1)<.1)
      const lead = step.support[lateral>0?0:1]
      assert(lead.reloaded && lead.finalLoad>300 && lead.slip>.01)
    }
  }
  const rescues = results.fresh.filter(r=>r.fixed.state!=='stable' && r.step.state==='stable')
  const losses = results.fresh.filter(r=>r.fixed.state==='stable' && r.step.state!=='stable')
  assert.equal(rescues.length,11)
  assert.equal(losses.length,0)
  for (const {step} of rescues) assert(step.support.every(f=>f.finalLoad>300))
  for (const grip of [.85,.4]) {
    const lateral = results.fresh.find(r=>r.grip===grip && r.lateral===31.3)
    assert.equal(lateral.step.state,'stable')
    assert(lateral.step.support[0].reloaded)
    assert.equal(results.fresh.find(r=>r.grip===grip && r.lateral===32.3).step.state,'fell')
  }
  console.log({rescues:rescues.length,losses:losses.length})
  console.table(results.fresh.map(({grip,lateral,forward,fixed,step})=>({grip,lateral,forward,fixed:fixed.state,
    step:step.state,peak:step.peak,rms:step.rms,unsupported:step.unsupported})))
})

async function placement(stage) {
  await withBrowser(async page => {
    await page.goto('/mujoco.html')
    await page.click('#reset')
    const rows = await page.evaluate(async stage => {
      const development = stage.startsWith('dev')
      const {createPlayer,observeRecovery} = await import('/src/body/browser-recovery.ts')
      const player = await createPlayer()
      const {model,data,feet,step,mj} = player
      const dt = model.opt.timestep
      const root = 3*mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,'pelvis')
      function run(y,x,grip,onset,candidate) {
        player.reset(true,grip,candidate,stage==='dev-narrow' ? .025 : .08)
        for(let i=0;i<Math.round(onset/dt);i++) step()
        if (x || y) player.push(y,x)
        const initial = [...data.qpos,...data.qvel]
        const observer = observeRecovery(player)
        const trace = []
        for(let i=0;i<observer.count;i++) {
          observer.advance()
          if(stage==='trace' && i%25===0 && i<600) {
            const [left,right] = feet
            trace.push({t:i*dt,comX:data.subtree_com[root],vx:data.subtree_linvel[root],
              leftX:data.xpos[3*left.ankle],rightX:data.xpos[3*right.ankle],
              leftN:left.load,rightN:right.load,tilt:player.tilt,z:data.qpos[2]})
          }
        }
        return {initial,trace,...observer.result}
      }
      const rows=[]
      if (stage!=='trace') {
        const cases = development ? [[32.3,-8.1,.712],[30.3,7.1,.362],[-31.3,0,.476],[-32.3,-8.1,.712],[28,-6,.52],[35,-10,.412]] :
          stage==='validate' ? [[29.4,-6.7,.506],[30.9,7.3,.486],[31.6,0,.346]] :
          [[27.6,-5.3,.434],[31.8,-7.4,.602],[34.7,-9.5,.534],[30.6,6.4,.392],[33.1,0,.664],[19.6,0,.322]]
        for(const grip of development ? [.85,.4]:stage==='validate'?[.65]:[.85,.45]) {
          const inputs = development ? cases:[[0,0,.372],...cases.flatMap(([y,x,t])=>[[y,x,t],[-y,x,t]])]
          for(const [y,x,onset] of inputs) {
            const baseline = run(y,x,grip,onset,0)
            for(const gain of development ? [.5,1,1.5]:[1.5]) {
              const candidate=run(y,x,grip,onset,gain)
              if(JSON.stringify(baseline.initial)!==JSON.stringify(candidate.initial)) throw Error('Unequal starts')
              rows.push({y,x,onset,grip,gain,baseline,candidate})
            }
          }
        }
        const first=rows.find(r=>r.y)
        const {y,x,grip,onset,gain}=first
        if(JSON.stringify(first.candidate)!==JSON.stringify(run(y,x,grip,onset,gain)) ||
          JSON.stringify(first.baseline)!==JSON.stringify(run(y,x,grip,onset,0))) throw Error('Reset diverged')
        return rows
      }
      for(const grip of [.85,.4]) for(const y of [32.3,-32.3]) for(const x of [-8.1,0]) {
        rows.push({grip,y,x,...run(y,x,grip,.712,0),candidate:run(y,x,grip,.712,1.5)})
      }
      return rows
    },stage)
    await writeFile('artifacts/recovery/placement/'+stage+'.json',JSON.stringify(rows,null,2))
    if(stage==='trace') return
    for(const {baseline,candidate} of rows.filter(r=>!r.y)) {
      assert.deepEqual(candidate,baseline)
      assert.equal(candidate.state,'stable')
      assert.equal(candidate.lead,'None')
    }
    for(const gain of new Set(rows.map(r=>r.gain))) {
      const pairs = rows.filter(r=>r.gain===gain && r.y)
      const stable = r=>r.state==='stable'
      const shared = pairs.filter(r=>stable(r.baseline)&&stable(r.candidate))
      const metrics = key=>({
        falls:pairs.filter(r=>r[key].state==='fell').length,
        slip:shared.reduce((s,r)=>s+r[key].support.reduce((t,f)=>t+f.slip,0),0)/shared.length,
        unsupported:shared.reduce((s,r)=>s+r[key].unsupported,0)/shared.length,
      })
      const rescues = pairs.filter(r=>!stable(r.baseline)&&stable(r.candidate)).length
      const losses = pairs.filter(r=>stable(r.baseline)&&!stable(r.candidate)).length
      const baseline=metrics('baseline'), candidate=metrics('candidate')
      const passes = rescues>losses && candidate.falls<=baseline.falls &&
        candidate.slip<=1.10*baseline.slip && candidate.unsupported<=1.10*baseline.unsupported
      console.log({gain,rescues,losses,shared:shared.length,baseline,candidate,passes})
      if(stage.startsWith('dev')) assert(rescues+losses>0 || pairs.some(r=>r.baseline.peak!==r.candidate.peak))
    }
  })
}

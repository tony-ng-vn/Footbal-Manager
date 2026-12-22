import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { withBrowser } from '../tools/body-browser.mjs'

const path = 'artifacts/walking'
const cloud = JSON.parse(await readFile('research/human-motion/walking-pilot/stopping/results.json','utf8'))
const keys = cloud.schema.row.split(' ')
const groups = cloud.groups.filter(g=>g.continued[0]===.45)
await withBrowser(async page=>{
  page.setDefaultTimeout(8000)
  await page.goto('/mujoco.html?policy=walk')
  await page.click('#reset')
  assert.equal(await page.locator('#stop-walking').count(),1)
  assert(await page.isDisabled('#stop-walking'))
  await mkdir(path,{recursive:true})
  const advance = count => page.evaluate(n=>{
    for(let i=0;i<n;i++) document.querySelector('#step').click()
    return document.querySelector('output').textContent
  },count)
  const reading = ()=>page.innerText('#stop-reading')
  await page.selectOption('#pause-at','2592')
  await page.selectOption('#response','now')
  assert.match(await advance(31),/^3\.100 s/)
  assert(await page.isDisabled('#stop-walking'))
  await advance(1)
  assert(await page.isEnabled('#stop-walking'))
  assert.match(await advance(20),/^5\.184 s . Paused/)
  await page.click('#stop-walking')
  assert(await page.isDisabled('#stop-walking'))
  assert.match(await advance(0),/^5\.184 s . Paused/)
  assert.match(await advance(25),/^7\.684 s . Paused/)
  assert.match(await reading(),/Travel 0\.129 m .*Settled in 1\.174 s/)
  assert.match(await page.innerText('#balance'),/Torque clips: 4 ticks/)
  await page.evaluate(()=>{
    document.querySelector('#compare-stop').click()
    document.querySelector('#toggle').click()
  })
  assert.match(await advance(53),/Paused/)
  assert.match(await reading(),/Waiting for load/)
  await advance(25)
  assert.match(await reading(),/Replanned after 0\.652 s .*Travel 0\.450 m .*Settled in 1\.894 s/)
  assert.match(await reading(),/0\.322 m farther/)
  assert.match(await page.innerText('#balance'),/Torque clips: 0 ticks/)
  await page.screenshot({path:path+'/stop-comparison.png',fullPage:true})
  await page.click('#reset')
  await page.selectOption('#pause-at','')
  assert.match(await advance(52),/^5\.200 s/)
  assert(await page.isDisabled('#stop-walking'))
  assert.match(await advance(31),/^8\.300 s .*forward 1\.93/)
  assert.match(await reading(),/Scheduled at 5\.800 s/)
  await page.click('#reset')
  await advance(32)
  await page.evaluate(()=>{
    document.querySelector('#toggle').click()
    document.querySelector('#stop-walking').click()
  })
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>3.2)
  assert.match(await advance(0),/Running/)
  assert.match(await reading(),/Exploratory .*Load-gated at 3\.200 s/)
  await page.click('#reset')

  // Sample the real integration state at each tick boundary. Retain a single
  // continued trajectory per lead in the page, never as an input to control.
  const trials = []
  for (const {continued,devPairs,rows} of groups) {
    const expected = rows.slice(1+2*devPairs).map(r=>Object.fromEntries(keys.map((key,i)=>[key,r[i]])))
    const lead = continued[1]
    const results = await page.evaluate(async lead=>{
      const {createPlayer} = await import('/src/body/browser-recovery.ts')
      const {createWalker,ticks,cueTicks} = await import('/src/body/browser-walking.ts')
      const player = await createPlayer()
      const walker = createWalker(player)
      const {mj,model,data,feet} = player
      const dt = model.opt.timestep
      const spec = mj.mjtState.mjSTATE_INTEGRATION.value
      const n = mj.mj_stateSize(model,spec)
      const buf = new mj.DoubleBuffer(n)
      const states = new Float64Array(ticks*n)
      const ctrl = new Float64Array(ticks*model.nu)
      const positions = new Float64Array(ticks)
      const velocity = new Float64Array(3*ticks)
      function run(policy,cue) {
        const reference = policy==='go'
        player.reset(false,.85)
        walker.reset(lead,!reference)
        if (walker.requestStop('wait')) throw Error('Accepted quiet cue')
        let torqueDelay=null, motionDelay=null, air=0, maxAbsY=0, minZ=Infinity, equalStates=0
        let firstClip=null, good=0, startX, x
        const slip = [0,0]
        for (let j=0;j<ticks && !walker.state;j++) {
          if (j===cue) {
            startX = data.qpos[0]
            if (!walker.requestStop(policy) || walker.requestStop(policy)) throw Error('Cue not latched once')
          }
          if (reference || j<=cue) {
            mj.mj_getState(model,data,buf,spec)
            const state = buf.GetView()
            if (reference) states.set(state,j*n)
            else {
              for (let k=0;k<n;k++) if (!Object.is(state[k],states[j*n+k])) throw Error('State mismatch at '+j)
              equalStates++
            }
          }
          x = data.qpos[0]
          const z = data.qpos[2], v = data.qvel.subarray(0,3)
          const speed = Math.hypot(...v)
          minZ = Math.min(minZ,z)
          maxAbsY = Math.max(maxAbsY,Math.abs(data.qpos[1]))
          if (reference) {
            positions[j] = x
            velocity.set(v,3*j)
          } else if (j>=cue && motionDelay===null &&
            Math.hypot(...v.map((a,k)=>a-velocity[j*3+k]))>.01) motionDelay = j-cue
          walker.step()
          if (reference) ctrl.set(data.ctrl,j*model.nu)
          else for (let k=0;k<model.nu;k++) {
            const change = data.ctrl[k]-ctrl[j*model.nu+k]
            if (j<cue && change!==0) throw Error('Motor mismatch before cue')
            if (Math.abs(change)>1e-8 && torqueDelay===null) torqueDelay=j-cue
            if (!firstClip && walker.clipTicks && Math.abs(data.ctrl[k])===model.actuator_ctrlrange[2*k+1])
              firstClip=[j,mj.mj_id2name(model,mj.mjtObj.mjOBJ_JOINT.value,k+1)]
          }
          for (let k=0;k<2;k++) slip[k]+=dt*feet[k].slip
          if (feet[0].load+feet[1].load<1) air++
          if (j>=cue) good = speed<=.05 && z>=.85 && player.tilt<=8 && feet.every(f=>f.load>=100) ? good+1 : 0
        }
        if (reference) return {state:walker.state,x,clipTicks:walker.clipTicks}
        const c = walker.cue
        const observed = walker.tick-cue
        if (c.dx!==x-startX || c.settled!==(good>=250 ? (observed-good)*dt : null))
          throw Error('Display differs from observed stop')
        return {policy,lead,cue,equalStates,observed,torqueDelay,motionDelay,
          settledDelay:observed-good,dx:c.dx,continuedDx:positions[walker.tick-1]-positions[cue],
          loads:c.loads,foot:c.foot,load:c.load,planDelay:c.delay,
          supportBefore:c.loads.filter(n=>n>=1).length,air,other:walker.other,
          clipTicks:walker.clipTicks,firstClip,minZ,maxAbsY,slipL:slip[0],slipR:slip[1],state:walker.state}
      }
      const baseline = run('go')
      const cases = cueTicks.flatMap(t=>['now','wait'].map(policy=>run(policy,t)))
      const repeat = run('wait',cueTicks.at(-1))
      buf.delete()
      return {version:mj.mj_versionString(),baseline,cases,repeat}
    },lead)
    const near = (x,y)=>assert(Math.abs(x-y)<.00001,`${x} vs ${y}`)
    assert.equal(results.baseline.state,'Continued')
    near(results.baseline.x,continued[2])
    assert.equal(results.baseline.clipTicks,0)
    assert.deepEqual(results.repeat,results.cases.at(-1))
    assert.equal(results.cases.length,expected.length)
    for (const row of results.cases) {
      const ref = expected.find(r=>r.cue===row.cue && row.policy===r.policy)
      assert.equal(row.state,'Settled')
      for (const k of ['equalStates','observed','supportBefore','torqueDelay','motionDelay',
        'settledDelay','air','other','clipTicks','firstClip']) assert.deepEqual(row[k],ref[k],k)
      for (const k of ['dx','continuedDx','minZ','maxAbsY','slipL','slipR']) near(row[k],ref[k])
      near(row.planDelay,row.torqueDelay*cloud.schema.dt)
      if (row.policy==='wait') assert(row.load>=100)
      assert(row.observed===1250 && row.minZ>=.65 && row.torqueDelay<=375 && row.settledDelay<=1000)
      assert(row.air<=10 && row.other===0 && Math.max(row.slipL,row.slipR)<.05 && row.maxAbsY<.1)
      assert.equal(row.clipTicks ? 'C' : '',ref.fail)
    }
    const [now,wait] = results.cases.slice(-2)
    const extra = wait.dx-now.dx
    near(extra,.321894)
    assert.equal(now.foot,lead)
    assert.equal(wait.foot,1-lead)
    console.log({lead,now,wait,extra})
    trials.push({lead,version:results.version,baseline:results.baseline,repeatMatched:true,cases:results.cases,extra})
  }
  await writeFile(path+'/stopping.json',JSON.stringify({chrome:page.context().browser().version(),trials},null,2)+'\n')
})

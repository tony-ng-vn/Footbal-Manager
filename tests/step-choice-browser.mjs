import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { withBrowser } from '../tools/body-browser.mjs'
import { createStepSelector } from '../src/body/step-choice.ts'

// The oldest of 30 samples still counts. The 31st expires even if its
// sideways speed is the largest, and the request tick can change the answer.
for (const [age,stay] of [[29,false],[30,true]]) {
  const selector = createStepSelector()
  selector.keepStep(0,-.37,false)
  for (let i=1;i<age;i++) selector.keepStep(0,0,false)
  assert.equal(selector.keepStep(-.03,-.36,true),!stay)
  assert.equal(selector.keepStep(0,1,true),!stay)
}

const path = 'artifacts/recovery/choice'
const csv = await readFile('research/human-motion/trailing-pilot/step-choice/cases.csv','utf8')
const [keys,...rows] = csv.trim().split('\n').map(line=>line.split(','))
const cases = rows.map(row=>Object.fromEntries(keys.map((key,i)=>[key,row[i]])))
await withBrowser(async page=>{
  page.setDefaultTimeout(8000)
  await page.goto('/mujoco.html')
  await page.click('#reset')
  assert.equal(await page.inputValue('#policy'),'step')
  assert.equal(await page.locator('#policy option[value=choice]').count(),1)
  await page.selectOption('#policy','choice')
  assert(await page.isHidden('#push'))
  await mkdir(path,{recursive:true})
  const advance = count=>page.evaluate(n=>{
    for(let i=0;i<n;i++) document.querySelector('#step').click()
    return document.querySelector('#choice-reading').textContent
  },count)
  assert.match(await advance(4),/No step requested/)
  assert.match(await advance(1),/First request at \+46 ms .*Stay/)
  await page.screenshot({path:path+'/decision.png',fullPage:true})
  await advance(80)
  assert.match(await page.innerText('#result'),/5 s: stable .*8 s: stable/)
  assert(await page.isDisabled('#toggle'))
  await page.selectOption('#choice-arm','step')
  assert.match(await advance(0),/428 ms to start/)
  await advance(18)
  assert.match(await page.innerText('#result'),/8 s: fell/)
  await page.selectOption('#choice-case','3')
  await page.selectOption('#choice-arm','choice')
  await page.selectOption('#choice-grip','0.30')
  assert.match(await advance(6),/First request at \+0 ms .*Step/)
  await page.screenshot({path:path+'/step.png',fullPage:true})
  await advance(79)
  assert.match(await page.innerText('#result'),/Combined load below 20 N: 84 ms/)
  await page.click('#reset')
  assert.match(await advance(0),/No step requested/)
  await page.selectOption('#policy','step')
  assert(await page.isEnabled('#push'))
  assert(await page.isHidden('#choice-controls'))
  assert.equal(await page.inputValue('#grip'),'0.85')
  await page.click('#push')
  await advance(50)
  assert.match(await page.innerText('#result'),/stable/)
  await page.goto('/mujoco.html?policy=choice')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>.5)
  await page.click('#toggle')
  assert.match(await advance(0),/First request at \+46 ms .*Stay/)

  const results = await page.evaluate(async ()=>{
    const {createPlayer} = await import('/src/body/browser-recovery.ts')
    const {createChoiceTrial,examples} = await import('/src/body/step-choice.ts')
    const player = await createPlayer()
    const trial = createChoiceTrial(player)
    const {data,mj,model,feet} = player
    const n = mj.mj_stateSize(model,mj.mjtState.mjSTATE_INTEGRATION.value)
    // One reusable buffer. Each step2 integration snapshot includes its control.
    const history = new Float64Array((4000+Math.max(...examples.map(s=>s.ms/2)))*2*n+n)
    function run(arm,input,grip,compare=0) {
      trial.reset(arm,input,grip)
      let samples = 0
      const costs = []
      function trace(state) {
        const offset = samples*n
        if (!compare) history.set(state,offset)
        else if (samples<compare) {
          for (let k=0;k<n;k++) if (!Object.is(history[offset+k],state[k]))
            throw Error(`Trace mismatch in case ${input.id} at sample ${samples}, field ${k}, ${arm}`)
        }
        samples++
      }
      for (let j=0;j<4400 && !trial.done;j++) {
        trial.advance(trace)
        if (j<input.ms/2 || trial.result.outcomes.endsWith('F')) continue
        const [a,b] = feet
        const load = a.load+b.load
        let energy = 0
        for (const u of data.actuator_force) energy+=u*u
        costs.push([load ? (a.load*a.slip+b.load*b.slip)/load : 0,load<20,energy/model.nu])
      }
      const {result} = trial
      if (!trial.done || result.invalid || samples<compare) throw Error(JSON.stringify(result))
      return {result,samples,costs}
    }
    const paired = []
    for (const grip of [.85,.30]) for (const input of examples) {
      const c = run('choice',input,grip)
      const {at,decision} = c.result
      const prefix = at===undefined ? c.samples : input.ms+at+1
      const s = run('fixed',input,grip,decision?.stay ? c.samples : prefix)
      const r = run('step',input,grip,decision?.stay ? prefix : c.samples)
      const selected = decision?.stay ? s : r
      if (c.samples!==selected.samples || JSON.stringify(c.costs)!==JSON.stringify(selected.costs))
        throw Error('Selected trajectory or costs diverged')
      if (input.id===8) {
        const repeat = run('choice',input,grip,c.samples)
        if (JSON.stringify(c)!==JSON.stringify(repeat)) throw Error('Reset diverged')
      }
      const ticks = Math.min(c.costs.length,r.costs.length)
      function matchedCosts({costs}) {
        let slip=0,air=0,energy=0
        for (const [speed,low,power] of costs.slice(0,ticks)) {
          slip+=speed*2
          if (low) air+=2
          energy+=power
        }
        return {slip,air,rms:Math.sqrt(energy/ticks)}
      }
      paired.push({grip,input,at,decision,prefix,matchedSamples:c.samples,resetChecked:input.id===8,
        S:s.result,R:r.result,C:c.result,matchedTicks:ticks,costR:matchedCosts(r),costC:matchedCosts(c)})
    }
    return {version:mj.mj_versionString(),paired}
  })
  results.chrome = page.context().browser().version()
  await writeFile(path+'/browser.json',JSON.stringify(results,null,2)+'\n')
  const near = (a,b,tolerance)=>assert(Math.abs(a-Number(b))<=tolerance,`${a} vs ${b} (+/-${tolerance})`)
  for (const pair of results.paired) {
    const {grip,input,at,decision,S,R,C} = pair
    assert.equal(pair.matchedTicks,Math.min(R.elapsed,C.elapsed)/2)
    const saved = cases.find(r=>+r.mu===grip && +r.k===input.id && +r.y===input.left &&
      +r.back===input.back && +r.ms===input.ms)
    assert(saved)
    console.log(grip,input.id,at,decision,S.outcomes,R.outcomes,C.outcomes,pair.costR,pair.costC)
    assert.equal(at,R.at)
    assert.equal(at,saved.at==='' ? undefined : +saved.at)
    assert.equal(decision ? decision.stay?'V':'R' : '-',saved.route)
    if (decision) {
      near(decision.maxY,saved.maxY,1e-6)
      near(decision.minX,saved.minX,1e-6)
    }
    for (const key of ['S','R','C']) {
      assert.equal(pair[key].outcomes,saved[key])
      assert.equal(pair[key].elapsed,+saved['end'+key])
      near(pair[key].peak,saved['peak'+key],.00001)
    }
    for (const key of ['R','C']) {
      const cost = pair['cost'+key]
      assert.equal(cost.air,+saved['air'+key])
      near(cost.slip,saved['slip'+key],.01)
      near(cost.rms,saved['rms'+key],.001)
    }
  }
})

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { withBrowser } from '../tools/body-browser.mjs'

const path = 'artifacts/walking'
const cloud = JSON.parse(await readFile('research/human-motion/walking-pilot/metrics.json','utf8'))
assert.equal(createHash('sha256').update(await readFile('research/body/player.xml')).digest('hex'),cloud.model)
await withBrowser(async page => {
  page.setDefaultTimeout(8000)
  await page.goto('/mujoco.html')
  await page.click('#reset')
  assert.equal(await page.inputValue('#policy'),'step')
  assert.equal(await page.locator('#policy option[value=walk]').count(),1)
  await page.selectOption('#policy','walk')
  await mkdir(path,{recursive:true})
  const advance = count => page.evaluate(n=>{
    for(let i=0;i<n;i++) document.querySelector('#step').click()
    return document.querySelector('output').textContent
  },count)
  assert.match(await advance(29),/^2\.900 s .*forward 0\.[1-9]/)
  await page.screenshot({path:path+'/walking.png',fullPage:true})
  assert.match(await advance(29),/^5\.800 s .*forward 1\.73/)
  assert.match(await page.innerText('#result'),/Stop requested/)
  assert.match(await advance(25),/^8\.300 s .*forward 1\.93/)
  assert.match(await page.innerText('#result'),/Stable/)
  await page.screenshot({path:path+'/stopped.png',fullPage:true})
  assert(await page.isDisabled('#push'))
  await page.selectOption('#lead','1')
  assert.match(await advance(0),/^0\.000 s . Paused/)
  await page.click('#toggle')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>.1)
  await page.click('#toggle')
  const paused = await advance(0)
  assert.match(paused,/Paused/)
  await page.waitForTimeout(100)
  assert.equal(await advance(0),paused)
  await page.click('#reset')
  assert.match(await advance(20),/lateral 0\./)
  assert.match(await page.innerText('#balance'),/Lead: Right.*Load L\/R [1-9]\d+ N \/ 0 N/)
  await page.click('#push')
  const push = {output:await advance(20),state:await page.innerText('#result')}
  assert.match(push.state,/Fell \/ Pushed/)
  await page.click('#reset')
  assert.match(await advance(83),/^8\.300 s .*forward 1\.93/)
  assert.match(await page.innerText('#result'),/Stable/)
  for (const policy of ['fixed','step']) {
    await page.selectOption('#policy',policy)
    await page.click('#push')
    const after = await advance(50)
    if (policy==='fixed') assert.match(after,/height 0\.1/)
    else assert.match(after,/height 0\.9/)
    assert.match(await page.innerText('#result'),policy==='fixed'?/fell/:/stable/)
  }

  // Use the same WASM player and controller without frame-rate sampling.
  // Nothing from the Cloud metrics enters the page.
  const results = await page.evaluate(async () => {
    const {createPlayer} = await import('/src/body/browser-recovery.ts')
    const {createWalker,command,start,stop,ticks} = await import('/src/body/browser-walking.ts')
    const player = await createPlayer()
    const walker = createWalker(player)
    const {mj,model,data,feet} = player
    const dt = model.opt.timestep
    function trial(lead) {
      player.reset(false,.85)
      walker.reset(lead)
      const slip = [0,0], samples = [[],[]]
      let air=0, minZ=Infinity, peakTilt=0, maxY=0, tailMinN=Infinity, peakN=0
      let x,y,begin,brake
      for (let j=0; j<ticks && !walker.state; j++) {
        x = data.qpos[0]
        y = data.qpos[1]
        if (j===Math.round(start/dt)) begin = x
        if (j===Math.round(stop/dt)) brake = x
        minZ = Math.min(minZ,data.qpos[2])
        maxY = Math.max(maxY,Math.abs(y))
        walker.step()
        peakTilt = Math.max(peakTilt,player.tilt)
        if (feet[0].load+feet[1].load<1) air += dt
        const {geom_xpos,geom_xmat} = data
        for (const [i,{sole,load,slip:speed}] of feet.entries()) {
          const h = 3*sole
          let z = geom_xpos[h+2]
          for (let k=0;k<3;k++) z -= Math.abs(geom_xmat[9*sole+6+k])*model.geom_size[h+k]
          samples[i].push({x:geom_xpos[h],z,load})
          slip[i] += dt*speed
          peakN = Math.max(peakN,load)
          if (j>=ticks-250) tailMinN = Math.min(tailMinN,load)
        }
      }
      // Match the pilot's clearance, duration, and sustained landing load.
      const land = []
      for (const [i,rows] of samples.entries()) {
        let first=-1, height=0
        rows.forEach(({x,z,load},j)=>{
          if (z>0 && !load) {
            if (first<0) first=j
            height=Math.max(height,z)
            return
          }
          if (first>0 && (j-first)*dt>=.04 && height>=.01) {
            let floor = 0
            for (let k=j;k<=j+50 && k+30<=rows.length;k++)
              floor=Math.max(floor,Math.min(...rows.slice(k,k+30).map(r=>r.load)))
            land.push([j*dt,i,(j-first)*dt,height,x-rows[first-1].x,x-samples[1-i][j].x,floor])
          }
          first=-1
          height=0
        })
      }
      land.sort((a,b)=>a[0]-b[0])
      let alternating=0, run=0, prev=-1
      for (const [,side,,,dx,ahead,load] of land) {
        run = dx>=.03 && ahead>=.03 && load>=100 ? (prev===side ? 1 : run+1) : 0
        alternating = Math.max(alternating,run)
        prev=side
      }
      return {lead,v:command,elapsed:data.time,end:(samples[0].length-1)*dt,
        state:walker.state,xy:[x,y],walkV:(brake-begin)/(stop-start),afterStop:x-brake,
        minZ,maxY,peakTilt,air,slip,peakN,tailMinN,land,alternating,
        clipTicks:walker.clipTicks,other:walker.other,tail:walker.tail,
        final:[...data.qpos,...data.qvel]}
    }
    return {version:mj.mj_versionString(),stop,trials:[0,1,0,1].map(trial)}
  })
  const [left,right,repeatLeft,repeatRight] = results.trials
  assert.deepEqual(left,repeatLeft)
  assert.deepEqual(right,repeatRight)
  results.trials = [left,right]
  results.repeatMatched = true
  results.chrome = page.context().browser().version()
  results.model = cloud.model
  results.rightLeadPush = {time:2,lateralNs:30,...push}
  await writeFile(path+'/browser.json',JSON.stringify(results,null,2)+'\n')
  console.log(results.version,results.chrome,push)
  assert.equal(results.stop,cloud.stop)
  for (const {final,...row} of results.trials) {
    console.log(row.lead,row.state,row.xy,row.walkV,row.alternating,row.afterStop,row.tail)
    const reference = cloud.trials.find(t=>t.mode==='fresh' && t.lead===row.lead)
    assert.equal(row.state,'Stable')
    assert.equal(row.v,reference.v)
    assert.equal(row.end,reference.end)
    assert(Math.abs(row.elapsed-8.3)<1e-7 && final.every(Number.isFinite))
    for (const key of ['alternating','other','air','clipTicks']) assert.equal(row[key],reference[key])
    const near = (x,y,tol)=>assert(Math.abs(x-y)<=tol,`${x} vs ${y}, tolerance ${tol}`)
    for (const key of ['walkV','afterStop','minZ','maxY','peakTilt','tailMinN','peakN','xy','slip','tail'])
      for (const [i,x] of [row[key]].flat().entries())
        near(x,[reference[key]].flat()[i],key.endsWith('N') ? 1 : .001)
    assert.equal(row.land.length,reference.land.length)
    row.land.forEach((event,i)=>event.forEach((x,k)=>near(x,reference.land[i][k],k===6 ? 2 : .002)))
  }
  await page.goto('/mujoco.html?policy=walk&lead=right')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
  assert.equal(await page.inputValue('#policy'),'walk')
  assert.equal(await page.inputValue('#lead'),'1')
})

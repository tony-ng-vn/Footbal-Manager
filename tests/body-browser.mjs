import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { withBrowser } from '../tools/body-browser.mjs'
import { checkPausedRestore } from './webgl-restore.mjs'

await mkdir('artifacts/body',{recursive:true})
await withBrowser(async page=>{
  await page.goto('/body.html')
  await page.waitForFunction(()=>window.__BODY__)
  const state = ()=>page.evaluate(()=>window.__BODY__.getState())
  const pause = ()=>page.evaluate(()=>window.__BODY__.pause())
  const step = ticks=>page.evaluate(n=>window.__BODY__.step(n),ticks)
  const shot = name=>page.screenshot({path:'artifacts/body/'+name+'.png'})
  const camera = name=>page.locator('#cameras').getByRole('button',{name}).click()
  await pause()
  await page.click('#reset')
  await step(0)
  assert(await page.evaluate(()=>window.__BODY__.view.renderer.getContext() instanceof WebGL2RenderingContext))
  await shot('sandbox')
  // Count only the page's requests. Two paused edits share one draw and
  // neither the draw nor another idle frame should start a loop.
  const paused = await page.evaluate(async()=>{
    const request = window.requestAnimationFrame
    const frame = ()=>new Promise(done=>request.call(window,done))
    const {renderer} = window.__BODY__.view
    const before = renderer.info.render.frame
    let requests = 0
    window.requestAnimationFrame = callback=>{ requests++; return request.call(window,callback) }
    try {
      document.getElementById('next').click()
      document.getElementById('prev').click()
      await frame()
      await frame()
      return {requests,draws:renderer.info.render.frame-before,fps:document.getElementById('fps').textContent}
    } finally {
      window.requestAnimationFrame = request
    }
  })
  assert.deepEqual(paused,{requests:1,draws:1,fps:'Paused'})
  await page.keyboard.press('ArrowRight')
  assert.equal((await state()).frame,1)
  await checkPausedRestore(page)
  await page.keyboard.press('ArrowLeft')
  assert.equal((await state()).frame,0)
  await page.click('#rates button:text-is("0.25×")')
  assert.equal((await state()).rate,.25)
  // At quarter speed an 8 ms display interval cannot advance a tick.
  // A camera edit during the same tick must still reach the renderer.
  const slow = await page.evaluate(async()=>{
    await new Promise(requestAnimationFrame)
    const request = window.requestAnimationFrame
    const {renderer} = window.__BODY__.view
    let next
    window.requestAnimationFrame = callback=>{ next = callback; return 1 }
    try {
      const start = performance.now()
      window.__BODY__.resume()
      next(start)
      const before = renderer.info.render.frame
      next(start+8)
      const idle = renderer.info.render.frame-before
      document.getElementById('fit').click()
      next(start+16)
      const edited = renderer.info.render.frame-before
      window.__BODY__.pause()
      next(start+24)
      return {idle,edited}
    } finally {
      window.requestAnimationFrame = request
    }
  })
  assert.deepEqual(slow,{idle:0,edited:1})
  await camera('Front')
  await page.click('#kick')
  await page.waitForFunction(()=>window.__BODY__.getState().world.touch)
  await pause()
  const {world} = await state()
  assert.equal(world.touch.side,'Right')
  await page.evaluate(()=>window.__BODY__.seek(66))
  await camera('Side')
  await shot('contact')
  await step(world.tick-66)
  assert.deepEqual((await state()).world,world)
  await camera('Broadcast')
  await page.evaluate(()=>window.__BODY__.seek(0))
  await step(200)
  await shot('broadcast')
  await page.click('#reset')
  await page.click('#rates button:text-is("1×")')
  const canvas = page.locator('canvas')
  const rect = await canvas.boundingBox()
  const pos = {x:rect.width*.68,y:rect.height*.67}
  await canvas.click({position:pos})
  await pause()
  await step(60)
  assert((await state()).world.player.x>.1)
  await page.keyboard.down('w')
  await pause()
  await step(100)
  await page.keyboard.up('w')
  assert((await state()).world.player.vy<0)
  await canvas.click({modifiers:['Shift'],position:pos})
  const point = (await state()).world.ball.position
  await page.click('#place')
  assert.notDeepEqual((await state()).world.ball.position,point)
  await page.click('#kits button:text-is("Amber")')
  await page.click('#custom')
  await page.locator('#shirt').fill('#98032c')
  await page.click('#custom')
  await page.click('#increase')
  await page.selectOption('#hair','Crop')
  await page.click('#skin button:nth-child(4)')
  const {look} = await state()
  assert(look.kit==='Amber' && look.skin===3 && look.number===9 && look.hair==='Crop')
  assert.equal(look.colours.shirt,'#98032c')
  await camera('Orbit')
  await shot('custom')
  await page.click('#review')
  await page.waitForFunction(()=>window.__BODY__.getState().recording)
  await page.click('#bones')
  await page.click('#contacts')
  for (const id of ['83_66','83_55','10_01','11_01']) {
    await page.selectOption('#recording',id)
    const {recording,last} = await state()
    assert.equal(recording,id)
    await page.locator('#seek').press('End')
    assert.equal((await state()).frame,last)
    await page.click('#prev')
    assert.equal((await state()).frame,last-1)
    await page.click('#next')
    assert.equal((await state()).frame,last)
  }
  await page.evaluate(()=>window.__BODY__.seek(410))
  await camera('Side')
  await shot('inspector')
  await page.click('#sandbox')
  await page.click('#reset')
  await page.click('#players button:text-is("22")')
  await pause()
  await step(50)
  assert.equal((await state()).population,22)
  assert.equal((await state()).camera,'Broadcast')
  // Only active players belong in the scene's matrix walk. Restore the same
  // meshes in formation order when the squad grows again.
  const counts = [6,1,6,22,22,1]
  const squads = await page.evaluate(counts=>{
    const {view,step} = window.__BODY__
    const scene = view.actor.mesh.parent
    const players = ()=>scene.children.filter(o=>o.isSkinnedMesh)
    const roster = players()
    return counts.map(count=>{
      Array.from(document.querySelectorAll('#players button')).find(b=>+b.textContent===count).click()
      step(2)
      return players().map(mesh=>roster.indexOf(mesh))
    })
  },counts)
  for (const [i,count] of counts.entries()) {
    assert.deepEqual(squads[i],Array.from({length:count},(_,j)=>j))
  }
  // A roster change and a separately ordered set of private observations
  // must produce the same bones, including the turn into the next frame.
  const {ordered,reordered,through} = await page.evaluate(async()=>{
    const {matchPlayers} = await import('/src/body/match.ts')
    const {matchMotion} = await import('/src/match-view/timeline.ts')
    const {watch,trackBall} = await import('/src/small-match/index.ts')
    const {RADIUS} = await import('/src/physics/types.ts')
    const cast = await matchPlayers()
    const {frames,events} = watch(42,1,{attention:trackBall})
    const reel = matchMotion(frames,events)
    const camera = window.__BODY__.view.camera
    function pose(tick) {
      cast.update(reel.pose(tick),camera,800)
      return cast.group.children.map(mesh=>mesh.skeleton.bones.map(b=>b.matrixWorld.toArray()))
    }
    let lastRead = -1
    const tracked = frames.map(frame=>({...frame,get beliefs(){
      lastRead = Math.max(lastRead,frame.tick)
      return frame.beliefs
    }}))
    cast.prepare(tracked,false,{events,radius:RADIUS})
    const early = pose(7.25), through = lastRead
    const last = pose(frames.length-1)
    const shuffled = structuredClone(frames)
    for (const frame of shuffled) {
      if (frame.tick%2) {
        frame.players.reverse()
        frame.boots.reverse()
        frame.intents.reverse()
      }
      frame.beliefs.push(frame.beliefs.shift())
    }
    // Reveal the other team on the final frame, then seek backwards.
    cast.prepare(shuffled,false,{events,radius:RADIUS})
    cast.update(frames[0],camera,800,false,p=>p.team===0)
    for (const mesh of cast.group.children) mesh.visible = true
    const reordered = [pose(frames.length-1),pose(7.25)]
    return {ordered:[last,early],reordered,through}
  })
  assert.equal(through,8,'A fractional pose needs gait only through the following tick')
  assert.deepEqual(reordered,ordered)
  for (const [width,height] of [[1024,720],[768,900],[390,844],[320,568]]) {
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>document.body.clientWidth===w,width)
    await step(1)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const c = await canvas.boundingBox()
    const b = await page.locator('#cameras').boundingBox()
    assert(b.x>=c.x && b.x+b.width<c.x+c.width)
    if (width===390) await shot('mobile')
  }
  await page.setViewportSize({width:1280,height:800})
  await page.goto('/?layout=possession')
  await page.waitForFunction(()=>window.__MATCH__)
  const snapshot = ()=>page.evaluate(()=>window.__MATCH__.getState())
  await page.evaluate(()=>{
    window.__MATCH__.pause()
    window.__MATCH__.restart()
    window.__MATCH__.step(8)
  })
  const before = await snapshot()
  await page.click('#inspect')
  await page.check('#detailed')
  assert(await page.isChecked('#detailed'))
  assert.deepEqual(await snapshot(),before)
  await page.click('#close')
  await shot('match')
  await page.evaluate(()=>{
    window.__MATCH__.loadScenario('full')
    window.__MATCH__.step(600)
  })
  assert.equal((await snapshot()).players.length,22)
  await shot('match-full')
  console.log('WebGL 2, replay, movement, strike, kit, all four recordings, 22 players, narrow layouts and Match Lab passed.')
})

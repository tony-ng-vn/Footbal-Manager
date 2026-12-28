// npm run bench:body. Use BODY_GPU=1 on a device with browser acceleration.
// Advance exactly two fixed ticks per draw. A slow renderer cannot hide work
// by skipping poses or by dropping players outside the frustum.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { withBrowser } from './body-browser.mjs'

const viewport = {width:960,height:540}
const frames = Number(process.env.BODY_FRAMES ?? 60)
assert(Number.isSafeInteger(frames) && frames>=10)
await mkdir('artifacts/body',{recursive:true})
await withBrowser(async page=>{
  await page.route('**/bench.html',route=>route.fulfill({contentType:'text/html',
    body:'<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><canvas style="width:100vw;height:100vh;display:block"></canvas>'}))
  await page.goto('/bench.html')
  const metadata = await page.evaluate(async()=>{
    const {loadMovements} = await import('/src/body/movement.ts')
    const {initialWorld,step} = await import('/src/body/controller.ts')
    const {formation} = await import('/src/body/session.ts')
    const {makeClips} = await import('/src/body/animation.ts')
    const {createBodyView} = await import('/src/body/view.ts')
    const {loadSimplifier} = await import('/src/body/detail.ts')
    const motion = await loadMovements()
    const view = createBodyView(document.querySelector('canvas'),makeClips(motion),{reduce:await loadSimplifier()})
    const gl = view.renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const pixel = new Uint8Array(4)
    const waitFrame = ()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const drain = ()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    window.benchmark = async(count,frames)=>{
      const state = initialWorld(motion)
      const input = {direction:{x:0,y:1},speed:2.8}
      view.squad(count)
      view.setPitch(true)
      view.setCamera('Broadcast')
      const pose = ()=>{
        step(state,input,motion)
        step(state,input,motion)
        view.update(state,undefined,formation(motion,state.player,count))
      }
      for (let i=0;i<10;i++) {
        await waitFrame()
        pose()
        view.draw()
      }
      drain()
      // Measure posing separately, with no GPU submission or readback.
      const saved = structuredClone(state)
      const cpu = performance.now()
      for (let i=0;i<160;i++) pose()
      const poseMs = (performance.now()-cpu)/160
      Object.assign(state,saved)
      await waitFrame()
      const intervals = []
      const start = performance.now()
      let before = start
      for (let i=0;i<frames;i++) {
        pose()
        view.draw()
        await waitFrame()
        const now = performance.now()
        intervals.push(now-before)
        before = now
      }
      // Flush only at the boundaries to avoid serializing the GPU each frame.
      drain()
      const ms = (performance.now()-start)/frames
      const {triangles,calls} = view.renderer.info.render
      const bodies = view.actor.mesh.parent.children.filter(o=>o.isSkinnedMesh && o.visible)
      const geometries = new Set(bodies.map(b=>b.geometry))
      const drawn = bodies.filter(b=>b.skeleton.boneTexture!==null)
      intervals.sort((a,b)=>a-b)
      return {players:count,drawn:drawn.length,geometries:geometries.size,triangles,calls,poseMs,
        fps:1000/ms,meanMs:ms,p50Ms:intervals[Math.ceil(frames*.5)-1],p95Ms:intervals[Math.ceil(frames*.95)-1]}
    }
    return {renderer,webgl:gl.getParameter(gl.VERSION),width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
  })
  console.log(metadata)
  const results = []
  for (const players of [1,6,22]) {
    const sample = await page.evaluate(([n,frames])=>window.benchmark(n,frames),[players,frames])
    assert.equal(sample.drawn,players)
    assert(sample.geometries<=2)
    console.log(Object.fromEntries(Object.entries(sample).map(([k,v])=>[k,+v.toFixed(2)])))
    results.push(sample)
    await page.screenshot({path:'artifacts/body/benchmark-'+players+'.png'})
  }
  await writeFile('artifacts/body/benchmark.json',JSON.stringify({...metadata,frames,results},null,2)+'\n')
},viewport)

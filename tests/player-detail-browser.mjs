// Run after npm run build. Use the real packed athlete and production import graph.
import assert from 'node:assert/strict'
import { withBrowser } from '../tools/body-browser.mjs'

await withBrowser(async page=>{
  await page.addInitScript(()=>{
    window.compilations = 0
    const instantiate = WebAssembly.instantiate
    WebAssembly.instantiate = (...args)=>{
      window.compilations++
      return instantiate(...args)
    }
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{
      if (detail.isScene) window.scene = detail
      if (detail.isWebGLRenderer) window.renderer = detail
    })
    window.triangles = ()=>{
      const counts = []
      window.scene.traverse(object=>{
        if (object.isSkinnedMesh) counts.push(object.geometry.index.count/3)
      })
      return counts.sort((a,b)=>a-b)
    }
  })
  async function open(path, {policy=false, unpacked=false, stall=false}={}) {
    let chunks = 0
    await page.route('**/assets/simplifier-*.js',route=>{
      chunks++
      if (!stall) return route.continue()
    })
    if (policy) await page.route('**/*.html*',async route=>{
      const response = await route.fetch()
      await route.fulfill({response,headers:{
        ...response.headers(), 'content-security-policy':"script-src 'self' 'unsafe-inline'",
      }})
    })
    if (unpacked) await page.route('**/assets/athlete-*.bin',route=>route.fulfill({path:'src/body/athlete.bin'}))
    await page.goto(path,{waitUntil:'commit'})
    await page.waitForFunction(()=>window.renderer?.info.render.frame>0,undefined,{timeout:10000})
    const meshes = () => page.evaluate(()=>window.triangles())
    const close = async expected=>{
      assert.equal(chunks,expected)
      assert.equal(await page.evaluate(()=>window.compilations),stall ? 0 : expected)
      await page.unrouteAll()
    }
    return {page,meshes,close}
  }

  // Packed detail must still work without permission to compile WebAssembly.
  const path = '/index.html'
  const packed = await open(path,{policy:true})
  const triangles = await packed.meshes()
  assert.equal(triangles.length,6)
  assert(triangles.some(n=>n<=6000))
  await packed.close(0)
  const legacy = await open(path,{unpacked:true})
  assert.deepEqual(await legacy.meshes(),triangles)
  await legacy.close(1)
  const stalled = await open(path,{unpacked:true,stall:true})
  assert((await stalled.meshes()).every(n=>n>6000))
  await stalled.close(1)

  // A paused lab needs one redraw when the optional chunk becomes available.
  for (const policy of [false,true]) {
    const {page,meshes,close} = await open('/body.html',{policy})
    assert.equal(await page.evaluate(()=>window.compilations),0)
    await page.evaluate(()=>{
      document.querySelector('#players button:last-child').click()
      if (document.querySelector('#play').ariaLabel==='Pause') document.querySelector('#play').click()
    })
    await page.waitForFunction(blocked=>{
      const counts = window.triangles()
      return counts.length===22 && window.compilations===1 &&
        counts.every(n=>blocked ? n>6000 : n<=2300)
    },policy,{timeout:10000})
    assert.equal((await meshes()).length,22)
    await close(1)
  }
},undefined,{previewMode:'production'})

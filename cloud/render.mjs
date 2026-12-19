import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import pixelmatch from 'pixelmatch'
import RAPIER from '@dimforge/rapier3d-compat'

await RAPIER.init()
const world = new RAPIER.World({x:0,y:-10,z:0})
const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
world.createCollider(RAPIER.ColliderDesc.ball(.5), body)
world.step()
assert(body.translation().y < 0, 'Rapier gravity')
world.free()

const browser = await chromium.launch({
  executablePath: process.env.GAME_CHROMIUM,
  args: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader',
         '--use-angle=swiftshader']
})
try {
  for (const api of ['WebGL2','WebGPU']) {
    const page = await browser.newPage({viewport:{width:200,height:100}})
    page.on('pageerror', console.error)
    page.on('console', msg => { if (msg.type()==='error') console.error(msg.text()) })
    // Use a secure loopback origin without opening a port or contacting the network.
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({contentType:'text/html',body:'<body style="margin:0"></body>'})
      if (/^\/three\.(core|webgpu|tsl|module)\.js$/.test(path))
        return route.fulfill({contentType:'text/javascript',path:'node_modules/three/build'+path})
      return route.abort()
    })
    await page.goto('http://localhost/')
    await page.evaluate(async api => {
      const gpu = api === 'WebGPU'
      const T = await import(gpu ? '/three.webgpu.js' : '/three.module.js')
      const renderer = gpu ? new T.WebGPURenderer() : new T.WebGLRenderer()
      if (gpu) {
        await renderer.init()
        if (!renderer.backend.isWebGPUBackend) throw Error('Unexpected WebGL fallback')
      } else if (!(renderer.getContext() instanceof WebGL2RenderingContext)) throw Error(api)
      renderer.setSize(200,100)
      // Chromium's software compositor can lose WebGPU swapchain textures.
      // Read back a real GPU render target and present its pixels on a 2D canvas.
      const target = gpu && new T.RenderTarget(200,100)
      const canvas = gpu ? document.createElement('canvas') : renderer.domElement
      if (gpu) {
        canvas.width = 200
        canvas.height = 100
        target.texture.colorSpace = T.SRGBColorSpace
        renderer.setRenderTarget(target)
      }
      document.body.append(canvas)
      const scene = new T.Scene()
      scene.background = new T.Color(0x106040)
      const camera = new T.OrthographicCamera(-2,2,1,-1,0.1,10)
      camera.position.z = 3
      const player = new T.Mesh(new T.BoxGeometry(.8,.8,.8),new T.MeshBasicMaterial({color:0xff4411}))
      player.position.x = -1
      scene.add(player)
      if (gpu) await renderer.compileAsync(scene,camera)
      window.draw = async () => {
        renderer.render(scene,camera)
        if (gpu) {
          const data = await renderer.readRenderTargetPixelsAsync(target,0,0,200,100)
          const pixels = new Uint8ClampedArray(data)
          canvas.getContext('2d').putImageData(new ImageData(pixels,200,100),0,0)
        }
      }
      onkeydown = e => { if (e.key==='ArrowRight') player.position.x = 1 }
    }, api)
    const frames = []
    for (const x of [50,150]) {
      if (frames.length) await page.keyboard.press('ArrowRight')
      await page.evaluate(()=>window.draw())
      const png = await page.screenshot({path:'artifacts/'+api+'-'+x+'.png'})
      const rgba = await sharp(png).ensureAlpha().raw().toBuffer()
      const offset = (50*200+x)*4
      assert(rgba[offset]>220 && rgba[offset+1]<110 && rgba[(50*200+100)*4+1]>70, api+' missing player or pitch')
      frames.push(rgba)
    }
    const changed = pixelmatch(...frames,null,200,100)
    assert(changed>2500 && changed<4000, api+' unexpected motion')
    console.log(api, changed, 'pixels changed')
    await page.close()
  }
} finally { await browser.close() }

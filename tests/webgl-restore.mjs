import assert from 'node:assert/strict'

export async function checkPausedRestore(page) {
  const recovery = await page.evaluate(async () => {
    const renderer = window.__BODY__?.view.renderer ?? window.renderer
    const canvas = renderer.domElement
    const next = () => new Promise(requestAnimationFrame)
    const event = name => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for ' + name)), 5000)
      canvas.addEventListener(name, () => { clearTimeout(timer); resolve() }, { once: true })
    })
    const state = () => ({
      tick: document.querySelector('#seek').value,
      play: document.querySelector('#play').getAttribute('aria-label'),
      color: renderer.getClearColor({ copy: c => c.getHex() }),
      alpha: renderer.getClearAlpha(),
    })
    await next()
    const before = state()
    const ext = renderer.getContext().getExtension('WEBGL_lose_context')
    const lost = event('webglcontextlost')
    ext.loseContext()
    await lost
    await next()
    const restored = event('webglcontextrestored')
    ext.restoreContext()
    await restored
    await next()
    await next()
    // Three starts a new frame counter for the restored context.
    const { frame, calls } = renderer.info.render
    return { before, after: state(), frame, calls }
  })
  assert.deepEqual(recovery.after, recovery.before)
  assert.equal(recovery.frame, 1, 'A paused restore should draw once and go back to sleep')
  assert(recovery.calls > 0, 'The recovered frame must draw the scene')
}

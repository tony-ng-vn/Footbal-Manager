// Exercise the normal entry, real worker, WebGL scene and review on one page.
// The test-only response is deliberately late. No call uses a model or credentials.
import assert from 'node:assert/strict'
import { withBrowser } from '../tools/body-browser.mjs'

const built = process.argv.includes('--built')
await withBrowser(
  async (page) => {
    page.setDefaultTimeout(15_000)
    const fallback = []
    page.on('console', (m) => {
      if (/Using the procedural footballer/.test(m.text())) fallback.push(m.text())
    })
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget()
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
        if (detail.isScene) window.world = detail
      })
      window.starts = 0
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args)
          window.starts++
          this.onmessageLog = []
          this.addEventListener('message', ({ data }) => {
            this.onmessageLog.push(data.first)
            if (data.roster) window.ids = data.roster.map((p) => p.id)
            window.lastFrame = data.first + data.count - 1
          })
        }
      }
      const original = window.fetch
      window.fetch = function (url, options) {
        if (url === '/__staff/status') return Promise.resolve(Response.json({ available: true }))
        if (url !== '/__staff/intent') return original.call(this, url, options)
        window.sent = JSON.parse(options.body)
        window.staffSignal = options.signal
        return new Promise((resolve) => {
          window.late = () => resolve(Response.json({ action: 'wider', amount: 3, player: 'selected' }))
        })
      }
    })
    let dialog = page.locator('#film-review')
    const $ = (id) => dialog.locator('#' + id)
    const press = (action) => dialog.locator('[data-act="' + action + '"]').click()
    const click = (id) => $(id).click()
    const choose = (id, value) => $(id).selectOption(value)
    const ask = async (text) => {
      await $('question').fill(text)
      await $('question').press('Enter')
    }
    const tick = (value) =>
      page.waitForFunction((n) => {
        const room = document.querySelector('#film-review>div')?.shadowRoot
        const match = room?.getElementById('match')
        return match?.dataset.tick === String(n) && match?.dataset.playback === 'paused'
      }, value)
    const nextFrame = () =>
      page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    const pose = () =>
      page.evaluate(() => {
        const players = []
        window.world.traverse((o) => {
          if (o.isSkinnedMesh) players.push(o)
        })
        const p = players[window.ids.indexOf('home-8')]
        const ball = window.world.getObjectByName('Match ball')
        return {
          roots: players.map((q) => q.position.toArray()),
          ball: ball.position.toArray(),
          spin: ball.quaternion.toArray(),
          foot: p.skeleton.getBoneByName('mixamorigRightFoot').matrixWorld.toArray(),
          camera: window.shot?.matrixWorld.toArray(),
          projection: window.shot?.projectionMatrix.toArray(),
        }
      })
    const ghost = dialog.locator('[data-ghost]')
    const drawing = () => ghost.getAttribute('transform')

    await page.goto('/eleven.html?seed=83167&passage=250&tick=336&speed=0.5')
    await page.locator('#match[data-state="paused"]').waitFor()
    await page.evaluate(() => {
      window.gameSurface = document.querySelector('#pitch')
      window.world.onAfterRender = (renderer, scene, camera) => {
        window.shot = camera
      }
    })
    await page.locator('#inspect-toggle').click()
    await page.selectOption('#player', 'home-8')
    await nextFrame()
    const game = await pose()
    assert.equal(game.roots.length, 22)
    await page.locator('#film').click()
    await tick(336)
    assert.equal(await $('player').inputValue(), 'home-8')
    assert.equal(await $('speed').inputValue(), '0.5')
    assert.equal(await $('pitch').evaluate((c) => c === window.gameSurface), true)
    assert.deepEqual((await pose()).roots, game.roots)
    assert.deepEqual((await pose()).ball, game.ball)
    assert.deepEqual((await pose()).spin, game.spin)
    await ask('When did the route close?')
    await tick(330)
    assert.match(await $('title').textContent(), /City 6 to City 8/)
    await ask('Could he see it?')
    assert.equal(await $('player').inputValue(), 'home-8')
    assert.match(await $('detail').textContent(), /City 6/)
    await choose('scene', 'pressure')
    await tick(336)
    // Click a real projected shirt, then refer to it without repeating a
    // number. The same camera is used by the pointer and the renderer.
    const point = await $('pitch').evaluate((canvas) => {
      const players = []
      window.world.traverse((o) => {
        if (o.isSkinnedMesh) players.push(o)
      })
      const p = players[window.ids.indexOf('away-10')].position.clone()
      p.y = 0.92
      p.project(window.shot)
      const { width, height } = canvas.getBoundingClientRect()
      return { x: ((1 + p.x) * width) / 2, y: ((1 - p.y) * height) / 2 }
    })
    await $('pitch').click({ position: point })
    assert.equal(await $('player').inputValue(), 'away-10')
    await ask('Stick with him instead.')
    await $('match').evaluate((m) => {
      if (m.dataset.playback !== 'playing') throw Error('Following a player never resumed playback')
    })
    await press('back')
    assert.equal(await $('match').getAttribute('data-playback'), 'paused')
    await choose('scene', 'turn')
    await choose('scene', 'pressure')
    await ask('How did they squeeze us here?')
    await tick(303)
    assert.match(await $('title').textContent(), /Liverpool 10/)
    await choose('speed', '2')
    await click('runThrough')
    await tick(336)
    await ask('When was the passing lane tightest?')
    await tick(330)
    assert.match(await $('detail').textContent(), /Liverpool 11/)
    await ask('Could the passer see the run?')
    await tick(321)
    assert.equal(await $('player').inputValue(), 'home-6')
    assert.equal(await $('target').inputValue(), 'home-8')
    await dialog.locator('summary').click()
    await $('readout').locator('strong').first().waitFor()
    assert.match(await $('role').textContent(), /16\.05/)
    await choose('scene', 'turn')
    await ask('Why did he change his run?')
    await tick(269)
    assert.match(await $('detail').textContent(), /13\.60/)
    await click('runThrough')
    await tick(280)
    const path = $('drawings').locator('polyline')
    assert((await path.getAttribute('points')).split(' ').length >= 12)
    await press('clear')
    assert.equal(await path.count(), 0)
    await choose('scene', 'pressure')
    await tick(336)
    await ask('Would going 3 metres wider help him?')
    const first = await drawing()
    await ask('One more change, 1 metre wider')
    await nextFrame()
    assert.notEqual(await drawing(), first)
    await ask('Undo the edit')
    await nextFrame()
    assert.equal(await drawing(), first)
    const box = await ghost.boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 42, y - 20, { steps: 5 })
    await page.mouse.up()
    await nextFrame()
    const revised = await drawing()
    assert.notEqual(revised, first)
    await click('save')
    await press('undo')
    await nextFrame()
    assert.equal(await drawing(), first)
    await press('clear')
    assert.equal(await ghost.count(), 0)
    await click('reopen')
    assert.equal(await drawing(), revised)
    assert.deepEqual((await pose()).roots, game.roots)
    await press('clear')
    await click('another')
    assert(await $('reveal').isDisabled())
    assert.equal(await $('drawings').locator('*').count(), 0)
    await tick(272)
    await click('reveal')
    await tick(242)
    assert.match(await $('detail').textContent(), /12\.10/)
    await choose('scene', 'pressure')
    await tick(336)

    if (!built) {
      await $('codex').check()
      const question = 'Could he get a bit wider?'
      await ask(question)
      await page.waitForFunction(() => window.late)
      assert.deepEqual(await page.evaluate(() => window.sent), { question })
      await choose('scene', 'turn')
      await tick(280)
      assert(await page.evaluate(() => window.staffSignal.aborted))
      await page.evaluate(() => window.late())
      await nextFrame()
      assert.equal(await ghost.count(), 0)
      assert.equal(await $('seek').inputValue(), '280')
      await $('codex').uncheck()
      await choose('scene', 'pressure')
    }
    await click('compareMotion')
    assert(await $('voteTie').isDisabled())
    assert((await $('board').isHidden()) && (await $('drawings').isHidden()))
    assert.equal(await $('speed').inputValue(), '1')
    await tick(345)
    assert((await $('revealMotion').isDisabled()) && (await $('voteTie').isDisabled()))
    await click('watchB')
    await tick(345)
    await click('voteTie')
    await click('revealMotion')
    assert.match(await $('prompt').textContent(), /tie/)
    for (const k of [882, 886, 887, 984, 986]) {
      await click('check' + k)
      await click('watchA')
      await nextFrame()
      const a = await pose()
      await click('watchB')
      await nextFrame()
      const b = await pose()
      const { foot: left, ...restA } = a,
        { foot: right, ...restB } = b
      assert.deepEqual(restA, restB, 'Camera, ball or player paths changed between arms')
      if (k === 882) assert.deepEqual(left, right)
      else assert.notDeepEqual(left, right, 'The probe missed the difference at frame ' + k)
    }
    await click('closeMotion')
    await tick(336)
    await click('return')
    await dialog.waitFor({ state: 'hidden' })
    await nextFrame()
    assert.equal(await page.locator('#player').inputValue(), 'home-8')
    assert.equal(await page.locator('#speed').inputValue(), '0.5')
    assert.equal(await page.locator('#seek').inputValue(), '336')
    assert.equal(await page.locator('#match').getAttribute('data-state'), 'paused')
    assert(await page.locator('#inspect').isVisible())
    assert.deepEqual(await pose(), game, 'Review did not restore the game picture')
    assert.equal(await page.evaluate(() => window.starts), 1)
    assert(await page.evaluate(() => window.lastFrame < 840))
    await page.keyboard.press('v')
    await tick(336)
    await click('reopen')
    assert.equal(await drawing(), revised)
    const main = page
    const next = main.context().waitForEvent('page')
    await click('changeClip')
    page = await next
    dialog = page.locator('#film-review')
    await page.waitForURL('**/eleven.html?seed=20261220&passage=144')
    await page.locator('#match[data-state="playing"]').waitFor()
    await page.keyboard.press('v')
    await dialog.waitFor()
    assert(await $('reopen').isDisabled())
    assert(await $('compareMotion').isHidden())
    await page.setViewportSize({ width: 390, height: 844 })
    await $('seek').evaluate((el) => {
      el.value = '230'
      el.dispatchEvent(new Event('input'))
    })
    await choose('player', 'home-4')
    await choose('target', 'away-11')
    await ask('How did the pressure arrive?')
    await tick(178)
    assert.match(await $('detail').textContent(), /7\.20 m to 0\.65 m/)
    assert(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth))
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await page.locator('#match[data-state="playing"]').waitFor()
    await page.close()
    page = main
    dialog = page.locator('#film-review')
    assert(await dialog.isVisible())
    assert.equal(await drawing(), revised)
    await click('return')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await page.locator('#seek').inputValue(), '336')
    // A previously saved marker cannot replace a changed picture.
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.includes('team-talk'))
      const saved = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ ...saved, picture: 'other-play' }))
    })
    await page.keyboard.press('v')
    await tick(336)
    assert(await $('reopen').isDisabled())
    await click('return')
    assert.deepEqual(fallback, [], 'The fitted footballer was replaced by a procedural fallback')
    console.log(
      'Verified real passage, staff controls, saved edit, clean comparison, movement and return on two seeds.',
    )
  },
  { width: 1280, height: 800 },
  { previewMode: built ? 'match' : undefined },
)

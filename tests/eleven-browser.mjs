// Compare the first 30 seconds, or use --full for both halves and the exact final frame.
import assert from 'node:assert/strict'
import { LessEqualCompare, LinearFilter, Matrix4, RedFormat, UnsignedByteType, UnsignedIntType, Vector3 } from 'three'
import { skyAndRed } from '../src/body/match.ts'
import { match, reference } from '../src/eleven/match.ts'
import { lookahead, packetRows, stripTicks } from '../src/eleven/playback.ts'
import { traceStep } from '../src/eleven/recording.ts'
import { displayRadius } from '../src/match-view/stage.ts'
import { TICK_HZ } from '../src/types.ts'
import { withBrowser } from '../tools/body-browser.mjs'

const built = process.argv.includes('--built')
const full = process.argv.includes('--full')
const workerOnly = process.argv.includes('--worker-only')
if (built && workerOnly) throw new Error('The worker-only check loads the development entry point.')
if (full && workerOnly) throw new Error('Use --full for the complete viewer check or --worker-only for the opening.')
const seed = process.argv.find(arg => arg.startsWith('--seed='))?.slice(7)
const fixture = reference(seed === undefined ? undefined : Number(seed))
const finish = 90 * 60 * TICK_HZ
// Compare whole packets through at least the first 30 seconds.
const prefix = Math.ceil(30 * TICK_HZ / packetRows) * packetRows - 1
const pictures = new Map(), inspections = new Map()
const otherSeed = (fixture.seed + 1) >>> 0, otherPictures = new Map()
let recording

await withBrowser(async page => {
  const workers = []
  page.on('worker', worker => workers.push(new URL(worker.url()).pathname))
  await page.addInitScript(({ until, full }) => {
    // Observe complete packets from the real worker without retaining the pose buffers.
    if (location.hash === '#reserve') until = Infinity
    window.recording = { end: -1 }
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        const log = window.recording = { end: -1, events: [], hits: [], changes: [] }
        const held = []
        if (window.holdOpening) window.heldPackets = held
        // Interrupt startup after the canvas opens, while players load.
        if (location.hash === '#slow') queueMicrotask(() => {
          const gl = document.querySelector('#pitch').getContext('webgl2')
          window.interruption = gl.getExtension('WEBGL_lose_context')
          window.interruption.loseContext()
        })
        this.addEventListener('message', event => {
          const { data } = event
          if (location.hash === '#resume' && (data.first > 0 || window.holdOpening)) {
            event.stopImmediatePropagation()
            held.push(() => this.onmessage(event))
            window.heldPackets = held
            if (held.length === 3) this.terminate()
            return
          }
          if (data.error || log.end >= until) return
          if (data.first !== log.end + 1) throw new Error('Recording gap at tick ' + data.first)
          log.end += data.count
          log.events.push(...data.events)
          log.hits.push(...data.hits)
          log.changes.push(...data.changes)
          log.final = data.final
          // The linked tick needs only its first packet, including the padding.
          if (!full && (location.hash === '#slow' || log.end >= until)) this.terminate()
        })
      }
    }
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) window.world = detail
      if (detail.isWebGLRenderer) window.renderer = detail
    })
  }, { until: full ? finish : prefix, full })

  if (workerOnly) {
    // Give the real Vite worker a same-origin page without starting the renderer.
    await page.route('**/parity.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
    await page.goto('/parity.html')
    await page.evaluate(config => {
      const worker = new Worker('/src/eleven/worker.ts', { type: 'module' })
      worker.onerror = event => { window.recording.error = event.message || 'Worker failed to load' }
      worker.onmessage = ({ data }) => {
        if (data.error) window.recording.error = data.error
        if (data.error) worker.terminate()
      }
      worker.postMessage(config)
    }, fixture)
    await page.waitForFunction(tick => window.recording.error || window.recording.end >= tick, prefix)
    recording = await page.evaluate(() => window.recording)
    assert.ifError(recording.error)
    assert.deepEqual(workers, ['/src/eleven/worker.ts'])
    assert.equal(recording.end, prefix)
    return
  }

  await page.goto('/eleven.html?seed=' + fixture.seed)
  const seek = page.locator('#seek')
  async function ready(end) {
    await page.waitForFunction(tick => document.querySelector('[role=alert]') ||
      (window.recording.end >= tick && document.querySelector('#seek').valueAsNumber > 0),
      end, { timeout: end === finish ? 300_000 : 30_000 })
    assert(await page.locator('#loading').isHidden(), await page.textContent('#loading'))
  }
  await ready(prefix)
  // Check after rendering. Three can replace a supplied target on the first shadow pass.
  const shadow = await page.evaluate(() => {
    const sun = window.world.children.find(light => light.isDirectionalLight && light.castShadow)
    const { texture, depthTexture } = sun.shadow.map
    return [texture.format, texture.type, depthTexture.type, depthTexture.compareFunction,
      depthTexture.minFilter, depthTexture.magFilter]
  })
  assert.deepEqual(shadow, [RedFormat, UnsignedByteType, UnsignedIntType, LessEqualCompare, LinearFilter, LinearFilter])
  assert.deepEqual(await page.locator('#home, #away').allTextContents(), fixture.teams.map(t => t.short))
  assert.equal(await seek.getAttribute('max'), String(finish))
  assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')
  const pauseDraws = await page.evaluate(async () => {
    let draws = 0
    const previous = window.world.onAfterRender
    window.world.onAfterRender = () => draws++
    document.querySelector('#play').click()
    await new Promise(requestAnimationFrame)
    window.world.onAfterRender = previous
    return draws
  })
  assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')
  assert.equal(pauseDraws, 0, 'Pause redrew an unchanged pitch')

  // Measure the actual tick deltas, allowing for the viewer's 125 ms frame cap.
  for (const speed of [1, 8]) {
    await page.selectOption('#speed', String(speed))
    await page.click('#play')
    const { ticks, ms } = await page.evaluate(async () => {
      const seek = document.querySelector('#seek')
      let t = await new Promise(requestAnimationFrame), ms = 0
      const start = seek.valueAsNumber
      while (ms < 100) {
        const now = await new Promise(requestAnimationFrame)
        ms += Math.min(now - t, 125)
        t = now
      }
      return { ticks: seek.valueAsNumber - start, ms }
    })
    const expected = ms * TICK_HZ * speed / 1000
    assert(Math.abs(ticks - expected) <= 1, speed + 'x advanced ' + ticks + ' ticks in ' + ms + ' ms')
    await page.click('#play')
  }

  function capturePicture(replayAt) {
    function read() {
      const players = [], balls = []
      window.world.traverseVisible(o => {
        if (o.isMesh && o.name === 'Match ball') balls.push(o.position.toArray())
        if (!o.isSkinnedMesh) return
        // The background of each shirt number texture is the jersey colour.
        const [r, g, b] = o.material.map.image.getContext('2d').getImageData(0, 0, 1, 1).data
        players.push([o.position.x, o.position.z, r * 65536 + g * 256 + b])
      })
      return {
        players, balls, rotation: window.world.getObjectByName('Match ball').quaternion.toArray(),
        tick: document.querySelector('#seek').valueAsNumber,
        score: document.querySelector('#score').textContent,
        period: document.querySelector('#period').textContent,
      }
    }
    if (!replayAt) return new Promise(requestAnimationFrame).then(read)
    // The hold can expire during a trip back to Playwright. Read and click
    // in the same callback that sees the requested period.
    if (document.querySelector('#period').textContent !== replayAt) return
    const shot = read()
    document.querySelector('#replay').click()
    return shot
  }

  async function picture(tick, period, { shots = pictures, replay = false } = {}) {
    const shot = replay
      ? await page.waitForFunction(capturePicture, period).then(handle => handle.jsonValue())
      : await page.evaluate(capturePicture)
    assert.equal(shot.tick, tick)
    assert.equal(shot.period, period)
    if (shots.has(tick))
      assert.deepEqual(shot.rotation, shots.get(tick).rotation, 'Seeking changed the ball orientation')
    shots.set(tick, shot)
  }

  await seek.press('Home')
  await picture(0, '1H')
  // Count distinct rigs that actually reach the renderer, even on a paused redraw.
  await page.evaluate(() => {
    const views = window.views = new Map()
    window.world.traverseVisible(o => {
      if (!o.isSkinnedMesh || !o.castShadow || !o.receiveShadow) return
      if (!o.skeleton.getBoneByName('mixamorigRightFoot')) return
      const rendered = o.onAfterRender
      o.onAfterRender = function (renderer, scene, camera) {
        rendered.apply(this, arguments)
        window.renderCamera = camera
        const position = camera.position.toArray().join()
        if (!views.has(position)) views.set(position, new Set())
        views.get(position).add(o.skeleton)
      }
    })
  })
  for (const camera of ['Touchline', 'Broadcast', 'Behind goal', 'Wide', 'Tactical']) {
    await page.selectOption('#camera', camera)
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  const views = await page.evaluate(() => [...window.views.values()].map(rigs => rigs.size))
  assert.equal(views.length, 5, 'Expected five different rendered camera positions')
  assert.equal(views.at(-1), 22, 'Tactical view must draw 22 independent rigs')
  assert.equal(await seek.inputValue(), '0', 'Changing camera advanced the paused match')

  const cameraMatrix = () => page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    const camera = window.renderCamera
    return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).toArray()
  })
  const ids = await page.locator('#player option').evaluateAll(options => options.map(o => o.value))
  assert.equal(ids.length, 22)
  const shirts = page.locator('#shape button')
  assert.deepEqual(await shirts.evaluateAll(nodes => nodes.map(node => node.value)), ids,
    'The overhead view should identify every player')
  const ballRing = page.locator('#shape .locator')
  assert(await ballRing.isVisible())
  await shirts.nth(16).click()
  assert.equal(await page.inputValue('#player'), ids[16])
  await ballRing.waitFor({ state: 'hidden' })
  await page.click('#close')
  await page.waitForSelector('#shape button')
  async function inspectAll(tick, period) {
    await picture(tick, period)
    const readings = new Map()
    const matrix = await cameraMatrix()
    for (const id of ids) {
      await page.selectOption('#player', id)
      readings.set(id, await page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const box = document.querySelector('.selection circle').getBoundingClientRect()
        const shirt = document.querySelector('.shirt').getBoundingClientRect()
        const controls = [...document.querySelectorAll('#inspect, .board, #announcement, #track, .controls')]
        const visible = [box, shirt].every(b => b.width > 0 && b.height > 0 && b.left >= 0 && b.top >= 0 &&
          b.right <= innerWidth && b.bottom <= innerHeight && controls.every(element => {
            const r = element.getBoundingClientRect()
            return b.left >= r.right || b.right <= r.left || b.top >= r.bottom || b.bottom <= r.top
          }))
        const texts = selector => Array.from(document.querySelectorAll(selector), el => el.textContent)
        const options = document.querySelector('#player').options
        return {
          visible, number: texts('.shirt text')[0],
          point: [box.left + box.width / 2, box.top + box.height / 2],
          role: texts('#role')[0], action: texts('#readout strong')[0], reason: texts('#readout p')[0],
          ball: texts('#readout .ball')[0], seen: texts('.in-sight'), memory: texts('.last-seen span'),
          ballMarked: !!document.querySelector('#overlay .ball'),
          marked: Array.from(document.querySelectorAll('.observed circle'), dot => options[dot.dataset.player].value),
        }
      }))
    }
    assert.deepEqual(ids.filter(id => !readings.get(id).visible), [], 'Clipped or covered selection at tick ' + tick)
    assert.equal(new Set([...readings.values()].map(info => info.point.join())).size, 22, 'Expected 22 highlights')
    inspections.set(tick, { readings, matrix: new Matrix4().fromArray(matrix), ...page.viewportSize() })
    const next = readings.get(ids.at(-1)).marked.at(-1)
    if (next) {
      await page.locator('.observed circle').last().click()
      assert.equal(await page.inputValue('#player'), next, 'A sighting selected the wrong player')
    }
  }

  await page.selectOption('#camera', 'Broadcast')
  await page.evaluate(() => new Promise(requestAnimationFrame))
  assert.equal(await page.locator('#shape button:visible').count(), 0)
  // A stale local tick can change the gait even when the player positions match.
  async function boundary() {
    await seek.fill(String(stripTicks))
    await picture(stripTicks, '1H')
    const feet = await page.evaluate(() => {
      const rigs = window.views.get(window.renderCamera.position.toArray().join())
      return [...rigs].map(rig => rig.getBoneByName('mixamorigRightFoot').matrixWorld.toArray())
    })
    return { players: pictures.get(stripTicks), camera: await cameraMatrix(), feet }
  }
  const overlapping = await boundary()
  await seek.fill(String(4 * stripTicks))
  await picture(4 * stripTicks, '1H')
  assert.deepEqual(await boundary(), overlapping, 'Overlapping and freshly decoded strips disagree')

  // Follow an observed result back to the short-lived request and then
  // the original choice, even if that choice was made at tick zero.
  const strike = await page.evaluate(() => window.recording.events.find(e => e.kind === 'strike'))
  await seek.fill(String(strike.decisionTick + 1))
  await page.click('#inspect-toggle')
  await page.selectOption('#player', strike.player)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const prior = page.locator('#readout .request-time')
  assert(await prior.count(), 'Missing contact link for ' + strike.player + ' at ' + await seek.inputValue() + ' ' + await page.textContent('#readout'))
  await prior.click()
  await picture(strike.decisionTick, '1H')
  assert.equal((await page.textContent('#readout strong')).toLowerCase(), strike.action)
  await page.click('#readout .aim-time')
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const choice = Number(await seek.inputValue())
  assert(choice < strike.decisionTick)
  await picture(choice, '1H')
  await page.click('#close')
  await seek.fill('192')
  const original = await cameraMatrix()
  await page.click('#inspect-toggle')
  await inspectAll(192, '1H')
  await page.click('#close')
  assert.deepEqual(await cameraMatrix(), original, 'Closing inspection changed the broadcast shot')
  await page.click('#inspect-toggle')
  await page.keyboard.press('Shift+ArrowRight')
  const stepped = async from => {
    await page.evaluate(() => new Promise(requestAnimationFrame))
    const to = Number(await seek.inputValue())
    assert(to > from && to <= from + traceStep)
    await picture(to, '1H')
    return to
  }
  const next = await stepped(192)
  await page.setViewportSize({ width: 480, height: 320 })
  await seek.press('ArrowRight')
  await stepped(next)
  assert(await page.locator('#readout strong').evaluate(action => {
    const r = action.getBoundingClientRect()
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === action
  }), 'Short landscape screens must show the action below the player picker')
  await page.setViewportSize({ width: 320, height: 568 })
  await seek.fill(String(20 * TICK_HZ))
  await inspectAll(20 * TICK_HZ, '1H')
  await page.click('#replay')
  assert(await page.locator('#inspect').isHidden())
  assert.equal(await page.inputValue('#speed'), '0.5')
  await page.click('#play')
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const passage = Number(await seek.inputValue())
  assert(passage >= 10 * TICK_HZ && passage < 20 * TICK_HZ)
  await page.click('#inspect-toggle')
  await page.selectOption('#player', ids[0])
  await page.evaluate(() => new Promise(requestAnimationFrame))
  assert.equal(Number(await seek.inputValue()), passage, 'Inspection left the replay passage')
  assert.equal(await page.textContent('#replay'), 'Return')
  await page.click('#replay')
  assert(await page.locator('#inspect').isHidden())
  await picture(20 * TICK_HZ, '1H')
  assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')
  assert.equal(await page.inputValue('#speed'), '8')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.click('#replay')
  await page.click('#play')
  await page.click('#back')
  await page.evaluate(() => new Promise(requestAnimationFrame))
  assert(Number(await seek.inputValue()) < 10 * TICK_HZ, 'Back skipped from the saved future tick')
  assert.equal(await page.textContent('#replay'), 'Return')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await picture(20 * TICK_HZ, '1H')
  assert.equal(await page.textContent('#replay'), 'Replay')
  await page.click('#back')
  await picture(10 * TICK_HZ, '1H')
  assert([...pictures.values()].some(p => Math.abs(p.rotation[3]) < .999),
    'Ball panels stayed fixed through open play')

  if (full) {
    async function finishReplay() {
      await page.selectOption('#speed', '32')
      await page.waitForFunction(() => document.querySelector('#replay').textContent === 'Replay')
      assert.equal(await page.inputValue('#speed'), '8')
    }

    // Change player during a long seek. No new shirt may inherit the previous trace.
    await page.setViewportSize({ width: 320, height: 568 })
    await page.selectOption('#camera', 'Behind goal')
    await page.click('#inspect-toggle')
    await seek.press('End')
    await page.selectOption('#player', ids.at(-1))
    assert(await page.evaluate(() => document.querySelector('#match').dataset.state !== 'buffering' ||
      !document.querySelector('#readout strong, #overlay circle')), 'Stale inspection during seek')
    await ready(finish)
    await page.waitForFunction(() => document.querySelector('#match').dataset.state === 'finished')
    // The full-time announcement occupied space above the pitch before this seek.
    await seek.fill(String(finish / 2 + 192))
    await inspectAll(finish / 2 + 192, '2H')
    await page.click('#play')
    assert(await page.locator('#inspect').isHidden())
    assert.equal(await page.inputValue('#camera'), 'Behind goal')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.click('#play')
    // A goal camera chosen before a long seek must show the new attack.
    // Use live contacts from either end rather than assuming a goal.
    const visits = await page.evaluate(length => [-1, 1].flatMap(side => {
      const touch = window.recording.events.find(e => e.kind === 'strike' && side * e.position.x > length / 4)
      return touch ? [[touch.decisionTick, side]] : []
    }), fixture.pitch.length)
    const seenEnds = new Map()
    for (const [tick, side] of [...visits, ...visits.slice().reverse()]) {
      await seek.fill(String(tick))
      const matrix = await cameraMatrix()
      assert.equal(await page.evaluate(() => Math.sign(window.renderCamera.position.x)), side,
        'Behind goal stayed at the other end after a seek')
      if (seenEnds.has(tick)) assert.deepEqual(matrix, seenEnds.get(tick))
      seenEnds.set(tick, matrix)
    }
    // At high speed a single frame can span both crossing and placement.
    // Check an actual goal if one happened, without requiring a certain result.
    const goal = await page.evaluate(() => window.recording.events.find(e => e.kind === 'goal'))
    if (goal) {
      const cut = Math.ceil(goal.time * TICK_HZ - 1e-9)
      await page.selectOption('#camera', 'Touchline')
      await page.selectOption('#speed', '8')
      await seek.fill(String(cut - TICK_HZ))
      // Pause on the crossing frame before a round trip can outlast the goal hold.
      await Promise.all([
        page.waitForFunction(t => {
          if (document.querySelector('#seek').valueAsNumber < t) return false
          document.querySelector('#play').click()
          return true
        }, cut),
        page.click('#play'),
      ])
      const goalFrame = () => page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        return {
          tick: document.querySelector('#seek').valueAsNumber,
          ball: window.world.getObjectByName('Match ball').position.toArray(),
          label: document.querySelector('#announcement:not([hidden])')?.textContent ?? '',
          score: document.querySelector('#score').textContent,
        }
      })
      const crossing = await goalFrame()
      assert.equal(crossing.tick, cut)
      assert(Math.hypot(crossing.ball[0] - goal.position.x, crossing.ball[2] - goal.position.y) < .001,
        'The line crossing disappeared before the restart')
      assert(crossing.label.includes(fixture.teams[goal.team].short))
      assert.equal(crossing.score, goal.team ? '0 - 1' : '1 - 0')
      await page.click('#inspect-toggle')
      assert.deepEqual(await goalFrame(), crossing, 'Inspect lost the goal')
      for (const automatic of [false, true]) {
        await page.click('#replay')
        if (automatic) await finishReplay()
        else await page.click('#replay')
        assert.deepEqual(await goalFrame(), crossing, 'Return lost the goal')
        assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')
      }
      await page.click('#play')
      await page.waitForFunction(t => document.querySelector('#seek').valueAsNumber > t, cut)
      await page.click('#play')
    }
    await seek.fill(String(finish / 2 - 1))
    await Promise.all([
      picture(finish / 2, 'HT', { replay: true }),
      page.click('#play'),
    ])
    await page.evaluate(() => new Promise(requestAnimationFrame))
    assert.equal(await page.textContent('#period'), '1H')
    assert(Number(await seek.inputValue()) < finish / 2)
    await finishReplay()
    await picture(finish / 2, 'HT')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')
    await page.waitForFunction(() => document.querySelector('#period').textContent === '2H')
    await seek.press('End')
    await picture(finish, 'FT')
    assert.equal(await page.textContent('#clock'), '90:00')
    assert.equal(await page.textContent('#announcement'), 'Full time')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'finished')
    await page.click('#back')
    await picture(finish - 10 * TICK_HZ, '2H')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')
    assert.equal(await page.textContent('#clock'), '89:50')
  }
  if (built) {
    assert.equal(workers.length, 1)
    assert.match(workers[0], /^\/assets\/worker-.+\.js$/)
  } else assert.deepEqual(workers, ['/src/eleven/worker.ts'])
  recording = await page.evaluate(() => window.recording)
  if (full) {
    // Return in the same JS job so collection cannot make the weak hit flaky.
    // The worker observer replaces window.recording on every construction.
    const returnTo = suffix => page.evaluate(({ other, url }) => {
      const first = window.recording
      document.querySelector('#seed').click()
      document.querySelector('#number').valueAsNumber = other
      document.querySelector('#settings').requestSubmit()
      const interrupted = window.recording
      history.replaceState(null, '', url)
      dispatchEvent(new PopStateEvent('popstate'))
      return {
        switched: first !== interrupted, restarted: interrupted !== window.recording,
        ready: document.querySelector('#seek').style.getPropertyValue('--ready'),
        marks: performance.getEntriesByName('match-full-time-ready').length,
      }
    }, { other: otherSeed, url: '?seed=' + fixture.seed + suffix })
    const restored = await returnTo('')
    assert.deepEqual(restored, { switched: true, restarted: false, ready: '100%', marks: 1 })
    await page.waitForSelector('#play')
    assert.equal(await page.textContent('#seed'), 'Seed ' + fixture.seed)
    assert.deepEqual(await page.locator('#player option').evaluateAll(options => options.map(o => o.value)), ids)
    await seek.press('End')
    await picture(finish, 'FT')
    assert.equal(await page.locator('#marks i').count(), recording.events.filter(e => e.kind === 'goal').length)

    // The worker input is identical at kickoff. A passage must still end
    // at 30 seconds, and a full match must keep recording past that limit.
    for (const passage of [true, false]) {
      const result = await returnTo(passage ? '&passage=0&tick=0' : '&tick=0')
      assert(result.switched && result.restarted && !result.marks)
      await page.waitForSelector('#play')
      const target = passage ? 30 * TICK_HZ - 1 : 35 * TICK_HZ
      assert.equal(await seek.getAttribute('max'), String(passage ? target : finish))
      await page.waitForFunction(tick => window.recording.end >= tick, target + lookahead)
      await seek.fill(String(target))
      await picture(target, '1H')
      if (passage) assert.equal(await page.textContent('#announcement'), 'End of passage')
      assert.equal(await page.evaluate(() => performance.getEntriesByName('match-full-time-ready').length), 0)
    }
  } else {
    assert.equal(recording.end, prefix)
    // Stall only packet delivery in a fresh run. The original first packet
    // and all user interaction still use the live controller.
    await page.goto('/eleven.html?seed=' + fixture.seed + '&tick=0&camera=Wide#resume')
    await page.waitForSelector('#play')
    await page.selectOption('#speed', '32')
    // A paused link can sleep before the worker finishes. A resize must still
    // redraw once, then leave the next frame for Play to request.
    const wake = await page.evaluate(async () => {
      const frame = window.requestAnimationFrame, previous = window.world.onAfterRender
      let requests = 0, draws = 0
      window.requestAnimationFrame = callback => { requests++; return frame(callback) }
      window.world.onAfterRender = () => draws++
      await new Promise(frame)
      const paused = requests
      window.dispatchEvent(new Event('resize'))
      window.dispatchEvent(new Event('resize'))
      await new Promise(frame)
      const resized = draws
      // Play can arrive after the browser has timestamped the next frame.
      // Only the 25 ms after Play count, or 16 ticks at 32x.
      let next
      window.requestAnimationFrame = callback => { next = callback }
      const click = performance.now()
      performance.now = () => click
      document.querySelector('#play').click()
      delete performance.now
      next(click - 10)
      const stale = draws - resized
      window.requestAnimationFrame = frame
      next(click + 25)
      window.world.onAfterRender = previous
      return { paused, requests, resized, stale, tick: document.querySelector('#seek').valueAsNumber }
    })
    assert.deepEqual(wake, { paused: 0, requests: 1, resized: 1, stale: 0, tick: 16 })
    await page.waitForFunction(tick => document.querySelector('#seek').valueAsNumber === tick, stripTicks)
    const renders = await page.evaluate(async () => {
      let count = 0
      window.world.onAfterRender = () => count++
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const stalled = count
      window.dispatchEvent(new Event('resize'))
      await new Promise(requestAnimationFrame)
      return { stalled, resized: count - stalled }
    })
    assert.deepEqual(renders, { stalled: 0, resized: 1 })
    assert.equal(await page.getAttribute('#match', 'data-state'), 'buffering', 'Hidden wait at live edge')
    assert.equal(Number(await seek.inputValue()), stripTicks, 'First packet must cover one padded strip')
    assert.equal(await page.textContent('#announcement'), 'Preparing match')
    await page.selectOption('#speed', '1')
    await page.waitForFunction(() => window.heldPackets?.length === 3)
    await page.evaluate(() => window.heldPackets[0]())
    await page.waitForFunction(tick => document.querySelector('#seek').valueAsNumber > tick, stripTicks)
    assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')
    assert(await page.getByText('Preparing match', { exact: true }).isHidden())
    await page.selectOption('#speed', '32')
    await page.waitForFunction(tick => document.querySelector('#seek').valueAsNumber === tick, stripTicks + packetRows)
    assert.equal(await page.getAttribute('#match', 'data-state'), 'buffering')
    // Replace a long seek with a tick in the third packet's camera padding.
    // Stay asleep through that packet and display it on the fourth delivery.
    const clock = await page.textContent('#clock')
    await seek.press('End')
    const target = stripTicks + 2 * packetRows + 1
    const pending = await page.evaluate(async target => {
      const frame = window.requestAnimationFrame, seek = document.querySelector('#seek')
      await new Promise(frame)
      let requests = 0
      window.requestAnimationFrame = callback => { requests++; return frame(callback) }
      seek.valueAsNumber = target
      seek.dispatchEvent(new Event('input'))
      await new Promise(frame)
      window.heldPackets[1]()
      await new Promise(frame)
      const waiting = [requests, document.querySelector('#match').dataset.state, document.querySelector('#clock').textContent]
      window.heldPackets[2]()
      await new Promise(frame)
      window.requestAnimationFrame = frame
      return { waiting, requests, state: document.querySelector('#match').dataset.state, tick: seek.valueAsNumber }
    }, target)
    assert.deepEqual(pending, { waiting: [1, 'buffering', clock], requests: 2, state: 'paused', tick: target })
    await seek.press('End')
    await page.click('#play')
    await page.evaluate(() => new Promise(requestAnimationFrame))
    assert.equal(Number(await seek.inputValue()), finish, 'Play discarded a pending seek')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'buffering')

    // Change seed with a pending seek and deliver a late packet from the old match.
    await page.click('#inspect-toggle')
    await page.click('#seed')
    await page.fill('#number', String(otherSeed))
    await page.evaluate(() => {
      window.originalScene = window.world
      document.querySelector('#settings').requestSubmit()
      window.heldPackets[0]()
    })
    await page.waitForSelector('#play')
    assert.equal(new URL(page.url()).search, '?seed=' + otherSeed)
    assert(await page.evaluate(() => window.originalScene === window.world))
    assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')
    assert.equal(await page.getAttribute('#inspect-toggle', 'aria-pressed'), 'false')
    assert.equal(await page.inputValue('#camera'), 'Broadcast')
    assert.equal(await page.inputValue('#speed'), '1')
    assert.equal(await shirts.count(), 22)
    assert.equal(await page.locator('#player option').count(), 22)
    // Home only dispatches an input event after the clock has advanced.
    await page.waitForFunction(() => document.querySelector('#seek').valueAsNumber > 0)
    await seek.press('Home')
    await picture(0, '1H', { shots: otherPictures })
    // Neither return can use the new worker until we explicitly release it.
    await page.evaluate(() => { window.holdOpening = true })
    await page.goBack()
    await page.waitForSelector('#play')
    assert.equal(await page.textContent('#seed'), 'Seed ' + fixture.seed)
    assert.equal(await page.inputValue('#camera'), 'Wide')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')
    await picture(0, '1H')
    await page.waitForFunction(() => window.heldPackets.length >= 2)
    await page.evaluate(tick => {
      const seek = document.querySelector('#seek')
      seek.valueAsNumber = tick
      seek.dispatchEvent(new Event('input'))
      window.heldPackets[0]()
    }, stripTicks + 1)
    assert.equal(await page.getAttribute('#match', 'data-state'), 'buffering')
    await page.evaluate(() => window.heldPackets[1]())
    await page.waitForFunction(() => document.querySelector('#match').dataset.state === 'paused')
    assert.equal(await page.textContent('#clock'), '00:06')
    assert.equal(await page.locator('#player option').count(), 22)
    await page.goForward()
    await page.waitForSelector('#play')
    assert.equal(await page.textContent('#seed'), 'Seed ' + otherSeed)
    assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')

    // Playwright keeps its pages visible. Drive visibility changes explicitly
    // and observe the commands sent to the real worker between packets.
    await page.goto('/eleven.html?seed=' + fixture.seed + '&tick=0&park=1#reserve')
    await page.waitForSelector('#play')
    await page.evaluate(() => {
      const send = Worker.prototype.postMessage
      window.commands = []
      Worker.prototype.postMessage = function (message, ...args) {
        if (typeof message === 'string') window.commands.push([message, window.recording.end])
        return send.call(this, message, ...args)
      }
      window.hide = hidden => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
        document.dispatchEvent(new Event('visibilitychange'))
      }
      window.hide(true)
    })
    await page.waitForFunction(() => window.commands.length)
    const [[command, through]] = await page.evaluate(() => window.commands)
    assert.equal(command, 'defer')
    assert(through >= 120 * TICK_HZ + lookahead, 'Camera padding consumed the playable reserve')
    // A seek must wake the hidden worker without waiting for another visibility event.
    const beyond = through + 4 * packetRows
    await seek.fill(String(beyond))
    await page.waitForFunction(() => document.querySelector('#match').dataset.state === 'paused')
    assert.equal(Number(await seek.inputValue()), beyond)
    assert(await page.evaluate(() => window.recording.end) >= beyond + lookahead)
    await seek.fill('0')
    await page.waitForFunction(() => document.querySelector('#match').dataset.state === 'paused')
    const controls = await page.evaluate(() => {
      window.hide(false)
      window.hide(true)
      document.querySelector('#play').click()
      window.hide(false)
      return window.commands.splice(0).map(([command]) => command)
    })
    assert.deepEqual(controls, ['defer', 'resume', 'defer', 'resume', 'defer', 'resume'])

    // A new seed opens a plain link. A hidden pause must keep preparing distant play.
    await page.click('#seed')
    await page.fill('#number', String(otherSeed))
    await page.evaluate(() => document.querySelector('#settings').requestSubmit())
    await page.waitForSelector('#play')
    assert.equal(new URL(page.url()).search, '?seed=' + otherSeed)
    await page.click('#play')
    assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')
    const pausedAt = Number(await seek.inputValue())
    await page.evaluate(() => window.hide(true))
    await page.waitForFunction(end => window.commands.length || window.recording.end >= end,
      pausedAt + 120 * TICK_HZ + lookahead + 2 * packetRows)
    assert.deepEqual(await page.evaluate(() => window.commands), [])

    // A link just past the first strip still fits in one compact packet.
    const linked = stripTicks + 1
    await page.goto('/eleven.html?seed=' + fixture.seed + '&tick=' + linked + '#slow')
    await page.waitForFunction(() => window.recording.end >= 0)
    const end = await page.evaluate(() => window.recording.end)
    assert(end >= linked + lookahead && (end + 1) * 22 <= 4096)
    await page.locator('#loading', { hasText: 'Reload' }).waitFor()
    await page.evaluate(() => window.interruption.restoreContext())
    await page.waitForSelector('#play')
    assert.equal(Number(await seek.inputValue()), linked)

    // This worker has stopped after its first packet. Recover twice using
    // only that recording, first asleep and then with a frame in flight.
    const starts = workers.length
    const recovery = await page.evaluate(async () => {
      const pitch = document.querySelector('#pitch'), seek = document.querySelector('#seek')
      const world = window.world, renderer = window.renderer
      const frame = window.requestAnimationFrame
      const next = () => new Promise(frame)
      const event = name => new Promise(resolve => pitch.addEventListener(name, resolve, { once: true }))
      const state = () => document.querySelector('#match').dataset.state
      const color = () => renderer.getClearColor({ copy: c => c.getHex() })
      const background = color(), previous = world.onAfterRender
      let draws = 0, requests = 0, delay = 0
      world.onAfterRender = () => draws++
      window.requestAnimationFrame = callback => {
        requests++
        return frame(now => callback(now + delay))
      }
      const results = []
      for (const playing of [false, true]) {
        const ext = pitch.getContext('webgl2').getExtension('WEBGL_lose_context')
        if (playing) document.querySelector('#play').click()
        const lost = event('webglcontextlost')
        ext.loseContext()
        await lost
        await next()
        draws = requests = 0
        const tick = seek.valueAsNumber
        dispatchEvent(new Event('resize'))
        await next()
        const asleep = !draws && !requests && document.querySelector('#panel').hidden
        // Charge a full second to the interruption, independent of GPU speed.
        delay = 1000
        const restored = event('webglcontextrestored')
        ext.restoreContext()
        await restored
        await next()
        delay = 0
        results.push({ asleep, draws, requests, state: state(), sameTick: tick === seek.valueAsNumber,
          sameScene: world === window.world && renderer === window.renderer && color() === background })
      }
      world.onAfterRender = previous
      window.requestAnimationFrame = frame
      return results
    })
    assert.deepEqual(recovery, ['paused', 'playing'].map((state, i) =>
      ({ asleep: true, draws: 1, requests: 1 + i, state, sameTick: true, sameScene: true })))
    await page.waitForFunction(tick => document.querySelector('#seek').valueAsNumber > tick, linked)
    await page.click('#play')
    assert.equal(workers.length, starts)

    // Isolate expected failures. Successful starts still use the real worker.
    const broken = await page.context().browser().newPage({ baseURL: new URL(page.url()).origin })
    {
      // Lose both attempts for each asset, then only the first after a manual reload.
      let requests = 0, styles = 0, starts = 0
      const entry = built ? '**/assets/eleven-*.js' : '**/src/eleven-view/view.ts'
      const stylesheet = built ? '**/assets/eleven-*.css' : '**/src/eleven-view/style.css'
      broken.on('worker', () => starts++)
      await broken.route(entry, route => ++requests <= 3 ? route.abort('connectionreset') : route.continue())
      await broken.route(stylesheet, async route => {
        if (++styles <= 3) return route.abort('connectionreset')
        // Let the paused viewer draw at the default canvas size before CSS arrives.
        await broken.waitForFunction(() => performance.getEntriesByName('match-first-frame').length)
        await route.continue()
      })
      await broken.goto('/eleven.html?seed=' + otherSeed + '&tick=' + linked)
      await broken.getByRole('alert').waitFor()
      assert.equal(requests, 2)
      assert.equal(styles, 2)
      assert.equal(starts, 0)
      await broken.getByRole('button', { name: 'Reload' }).click()
      await broken.waitForSelector('#play')
      await broken.waitForFunction(() => {
        const gl = document.querySelector('#pitch').getContext('webgl2')
        return gl.drawingBufferWidth === innerWidth && gl.drawingBufferHeight === innerHeight
      })
      assert.equal(requests, 4)
      assert.equal(styles, 4)
      assert.equal(starts, 1)
      assert.equal(await broken.textContent('#seed'), 'Seed ' + otherSeed)
      assert.equal(Number(await broken.inputValue('#seek')), linked)
      await broken.unroute(entry)
      await broken.unroute(stylesheet)
      if (!built) {
        // Vite reports transform errors over HTTP before the overlay arrives.
        const failed = []
        await broken.route('**/src/eleven-view/*', route => {
          failed.push(route.request().resourceType())
          return route.fulfill({ status: 500 })
        })
        await broken.reload()
        assert.deepEqual(failed.sort(), ['script', 'stylesheet'])
        await broken.unroute('**/src/eleven-view/*')
      }
    }
    const unexpected = []
    broken.on('pageerror', error => unexpected.push(error.message))
    await broken.addInitScript(() => {
      const failure = new URLSearchParams(location.search).get('failure')
      window.attempts = []
      const stalled = ['stall', 'original', 'silent'].includes(failure)
      if (stalled) {
        // The test holds setup instead of the network. Only expose a
        // previous seed's timing, which must not suppress a retry.
        const entries = performance.getEntriesByName.bind(performance)
        performance.getEntriesByName = (url, type) => type === 'resource'
          ? [{ startTime: 0, decodedBodySize: 1 }] : entries(url, type)
        PerformanceObserverEntryList.prototype.getEntriesByName = performance.getEntriesByName
      }
      // After many seed changes or hot updates the page may stop retaining timings.
      if (failure === 'downloaded') performance.setResourceTimingBufferSize(0)
      if (stalled || failure === 'downloaded') {
        // Advance visible startup frames until the retry or terminal failure.
        // Resume real frames before rendering the winning worker's recording.
        const frame = window.requestAnimationFrame
        let now = performance.now(), steps = 0
        window.requestAnimationFrame = callback => {
          if (failure === 'downloaded' && !window.held) return frame(callback)
          if (++steps > 400 || (failure !== 'silent' && window.attempts.length >= 2)) {
            window.held?.(steps)
            window.held = undefined
            return frame(callback)
          }
          queueMicrotask(() => callback(now += 125))
        }
      }
      window.Worker = class extends Worker {
        constructor(url, options) {
          super(url, options)
          this.url = String(url)
          // Intercept the real first packet before the viewer registers onmessage.
          if (failure === 'downloaded') this.addEventListener('message', event => {
            event.stopImmediatePropagation()
            super.terminate()
            window.held = frames => {
              this.heldFrames = frames
              this.onmessage(event)
            }
          }, { once: true })
        }
        postMessage(setup) {
          if (typeof setup === 'string') return super.postMessage(setup)
          const attempt = window.attempts.push(this)
          if (failure === 'downloaded') {
            if (attempt > 1) return
            return super.postMessage(setup)
          }
          if (stalled && attempt > 2) return super.postMessage(setup)
          if (stalled) {
            this.start = () => super.postMessage(setup)
            if (attempt === 2 && failure !== 'silent') window.attempts[failure === 'original' ? 0 : 1].start()
            return
          }
          if (failure === 'recover' && attempt === 2) return super.postMessage(setup)
          if (failure === 'partial') {
            this.addEventListener('message', () => this.dispatchEvent(new Event('error')), { once: true })
            return super.postMessage(setup)
          }
          if (failure === 'message') return this.dispatchEvent(new MessageEvent('messageerror'))
          if (failure === 'runtime') return this.dispatchEvent(new ErrorEvent('error', { message: 'Worker crashed' }))
          if (failure === 'simulation')
            return this.dispatchEvent(new MessageEvent('message', { data: { error: 'Simulation failed' } }))
          if (failure === 'setup' || (failure === 'retrySetup' && attempt === 2)) throw new Error('Setup failed')
          this.dispatchEvent(new Event('error'))
          // A late error from the replaced worker must not kill its successor.
          if (failure === 'recover') this.dispatchEvent(new MessageEvent('messageerror'))
        }
        terminate() {
          this.stopped = true
          super.terminate()
        }
      }
    })
    const link = '/eleven.html?seed=' + otherSeed + '&tick=' + linked + '&failure='
    await broken.goto(link + 'downloaded')
    await broken.waitForSelector('#play')
    assert.deepEqual(await broken.evaluate(() => window.attempts.map(w => w.heldFrames > 400)), [true])
    for (const failure of ['recover', 'stall', 'original']) {
      await broken.goto(link + failure)
      await broken.waitForSelector('#play')
      const attempts = await broken.evaluate(() => window.attempts.map(w => {
        if (w.stopped) {
          w.dispatchEvent(new MessageEvent('message', { data: { error: 'Late packet' } }))
          w.dispatchEvent(new ErrorEvent('error', { message: 'Late error' }))
        }
        return { url: w.url, stopped: !!w.stopped }
      }))
      assert.deepEqual(attempts.map(w => w.stopped), failure === 'original' ? [false, true] : [true, false])
      const [first, second] = attempts.map(w => new URL(w.url))
      assert.equal(second.origin + second.pathname, first.origin + first.pathname)
      assert.equal(second.search === first.search, failure === 'recover')
      if (!built && failure !== 'recover') assert(second.search.endsWith('&' + first.search.slice(1)))
      assert.equal(await broken.getAttribute('#match', 'data-state'), 'paused')
      assert.equal(Number(await broken.inputValue('#seek')), linked)
      assert.equal(await broken.locator('#player option').count(), 22)
      if (failure === 'stall') {
        await broken.evaluate(seed => {
          history.pushState(null, '', '?seed=' + seed)
          dispatchEvent(new PopStateEvent('popstate'))
        }, fixture.seed)
        await broken.waitForSelector('#play')
        assert.deepEqual(await broken.evaluate(() => window.attempts.map(w => w.url)), [first.href, second.href, second.href])
      }
    }
    for (const [failure, attempts, message] of [
      ['message', 1, /Reload/], ['runtime', 1, /Worker crashed/], ['simulation', 1, /Simulation failed/],
      ['partial', 1, /could not load/], ['twice', 2, /could not load/],
      ['setup', 1, /Setup failed/], ['retrySetup', 2, /Setup failed/],
      ['silent', 2, /did not respond/],
    ]) {
      await broken.goto(link + failure)
      await broken.getByRole('alert').waitFor()
      assert.equal(await broken.getAttribute('#match', 'data-state'), 'failed')
      assert.match(await broken.textContent('#loading'), message)
      assert.deepEqual(await broken.evaluate(() => window.attempts.map(w => w.stopped)), Array(attempts).fill(true))
      if (failure === 'partial') assert.equal(await broken.locator('#player option').count(), 22)
    }
    await broken.close()
    assert.deepEqual(unexpected, [])
  }
}, { width: 1280, height: 800 }, { previewMode: built ? 'match' : undefined })

// Run the generator fresh after closing Chromium. Only the display poses use Float32.
const byPosition = (a, b) => a[0] - b[0] || a[1] - b[1]
function checkPicture({ tick, players, score, ball }, shot) {
  assert.equal(shot.score, score.join(' - '))
  assert.deepEqual(shot.balls, [[Math.fround(ball.x), Math.fround(ball.z) + displayRadius, Math.fround(ball.y)]])
  const expected = players.map(p => {
    const kit = skyAndRed[p.team][p.keeper ? 'keeper' : 'outfield']
    return [Math.fround(p.x), Math.fround(p.y), parseInt(kit.shirt.slice(1), 16)]
  })
  assert.deepEqual(shot.players.sort(byPosition), expected.sort(byPosition), 'Players and kits at tick ' + tick)
  if (tick === 0 || tick === finish / 2) {
    const keepers = skyAndRed.map(kit => parseInt(kit.keeper.shirt.slice(1), 16))
    const ends = shot.players.filter(([, , shirt]) => keepers.includes(shirt)).map(([x]) => Math.sign(x))
    assert.deepEqual(ends, [-1, 1], 'Expected one keeper jersey at each end')
  }
}

function checkInspector({ players, intents, tick }, { readings, matrix, width, height }) {
  assert.deepEqual(new Set(readings.keys()), new Set(players.map(p => p.id)))
  for (const [i, p] of players.entries()) {
    const team = fixture.teams[p.team]
    const role = team.plan.roles.find(r => r.number === p.number)
    const info = readings.get(p.id)
    const q = new Vector3(p.x, 0, p.y).applyMatrix4(matrix)
    assert(Math.hypot(info.point[0] - (1 + q.x) * width / 2, info.point[1] - (1 - q.y) * height / 2) < 1,
      'Selection must follow ' + p.id + ' at tick ' + tick)
    assert(info.checked, 'Missing private comparison for ' + p.id)
    assert.equal(info.number, String(p.number), p.id)
    assert(info.role.startsWith(team.name + ' / ' + role.duty.replace('-', ' ') + ' / '), p.id)
    assert.equal(info.action.toLowerCase(), intents[i].action, p.id)
    assert(info.reason.startsWith(intents[i].reason), p.id)
  }
}

// Compare the displayed identities and ages with the private sensor before recording.
function observe({ tick, self, others, ball }) {
  const info = inspections.get(tick)?.readings.get(self.id)
  if (!info) return
  const seen = [], memory = []
  for (const [i, team] of fixture.teams.entries()) {
    const shirts = others.filter(p => p.team === i && !p.age).map(p => p.number).sort((a, b) => a - b)
    if (shirts.length) seen.push(team.short + ' ' + shirts.join(', '))
  }
  for (const p of others) if (p.age > 0)
    memory.push(fixture.teams[p.team].short + ' ' + p.number + ' (' + p.age.toFixed(2) + ' s)')
  assert.deepEqual(info.seen, seen, 'Visible shirts for ' + self.id)
  assert.deepEqual(info.memory.sort(), memory.sort(), 'Remembered shirts for ' + self.id)
  assert.deepEqual(info.marked.sort(), others.filter(p => !p.age).map(p => p.id).sort(), 'Only current sightings should be marked')
  assert.equal(info.ballMarked, ball?.age === 0, 'Missing or stale ball for ' + self.id)
  if (!ball) assert.equal(info.ball, 'Ball position unknown.', self.id)
  else if (ball.age) assert(info.ball.includes(ball.age.toFixed(2) + ' s ago'), self.id)
  else assert.equal(info.ball, 'Ball position known now.', self.id)
  info.checked = true
}

const changes = [], hits = []
if (otherPictures.size) checkPicture(match(reference(otherSeed)).next().value.frame, otherPictures.get(0))
let index = 0, last, anchor
for (const { frame, events, frameHits, changes: commands } of match(fixture, { seconds: recording.end / TICK_HZ, observe })) {
  // Identical replays can both be stuck. Flag a live ball confined to a
  // single stride for 15 seconds, well beyond a normal wait to play it.
  if (frame.restart) anchor = undefined
  else if (!anchor || Math.hypot(frame.ball.x - anchor.x, frame.ball.y - anchor.y) > .6)
    anchor = { tick: frame.tick, x: frame.ball.x, y: frame.ball.y }
  else assert(frame.tick - anchor.tick < 15 * TICK_HZ, 'Live ball stalled from tick ' + anchor.tick + ' on seed ' + fixture.seed)
  if (pictures.has(frame.tick)) checkPicture(frame, pictures.get(frame.tick))
  if (inspections.has(frame.tick)) checkInspector(frame, inspections.get(frame.tick))
  for (const event of events) {
    assert.deepEqual(recording.events[index], event, 'Event ' + index + ' at tick ' + frame.tick)
    index++
  }
  changes.push(...commands)
  if (frameHits) hits.push(...frameHits)
  last = frame
}
assert(index > 1 && recording.events.some(event => event.kind === 'strike'))
assert.equal(recording.events.length, index)
assert.deepEqual(recording.changes, changes)
assert.deepEqual(recording.hits, hits)
if (full) {
  assert.equal(last.tick, finish)
  assert.deepEqual(recording.final, last)
}
console.log(workerOnly ? '11v11 worker only, seed' : '11v11 seed', fixture.seed, 'matched Node', process.version, 'through tick', recording.end,
  { events: index, changes: changes.length, impacts: hits.length })

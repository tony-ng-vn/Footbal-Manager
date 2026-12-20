// Compare the first 30 seconds, or use --full for both halves and the exact final frame.
import assert from 'node:assert/strict'
import { skyAndRed } from '../src/body/match.ts'
import { match, reference } from '../src/eleven/match.ts'
import { displayRadius } from '../src/match-view/stage.ts'
import { TICK_HZ } from '../src/types.ts'
import { withBrowser } from '../tools/body-browser.mjs'

const full = process.argv.includes('--full')
const seed = process.argv.find(arg => arg.startsWith('--seed='))?.slice(7)
const fixture = reference(seed === undefined ? undefined : Number(seed))
const finish = 90 * 60 * TICK_HZ
const prefix = 30 * TICK_HZ - 1
const inspectAt = 20 * TICK_HZ
const pictures = new Map(), inspected = new Map()
let recording

await withBrowser(async page => {
  const workers = []
  page.on('worker', worker => workers.push(new URL(worker.url()).pathname))
  await page.addInitScript(until => {
    // Observe complete packets from the real worker without retaining the pose buffers.
    const log = window.recording = { end: -1, events: [], hits: [], changes: [] }
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data }) => {
          if (data.error || log.end >= until) return
          if (data.first !== log.end + 1) throw new Error('Recording gap at tick ' + data.first)
          log.end += data.count
          log.events.push(...data.events)
          log.hits.push(...data.hits)
          log.changes.push(...data.changes)
          log.final = data.final
        })
      }
    }
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) window.world = detail
    })
  }, full ? finish : prefix)

  await page.goto('/eleven.html?seed=' + fixture.seed)
  const seek = page.locator('#seek')
  async function ready(end) {
    await page.waitForFunction(tick => document.querySelector('[role=alert]') ||
      (window.recording.end >= tick && document.querySelector('#seek').valueAsNumber > 0),
      end, { timeout: end === finish ? 300_000 : 30_000 })
    assert(await page.locator('#loading').isHidden(), await page.textContent('#loading'))
  }
  await ready(prefix)
  assert.deepEqual(await page.locator('#home, #away').allTextContents(), fixture.teams.map(t => t.short))
  assert.equal(await seek.getAttribute('max'), String(finish))
  assert.equal(await page.getAttribute('#match', 'data-state'), 'playing')
  await page.click('#play')
  assert.equal(await page.getAttribute('#match', 'data-state'), 'paused')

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

  async function picture(tick, period) {
    const shot = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const players = [], balls = []
      window.world.traverseVisible(o => {
        if (o.isMesh && o.name === 'Match ball') balls.push(o.position.toArray())
        if (!o.isSkinnedMesh) return
        // The background of each shirt number texture is the jersey colour.
        const [r, g, b] = o.material.map.image.getContext('2d').getImageData(0, 0, 1, 1).data
        players.push([o.position.x, o.position.z, r * 65536 + g * 256 + b])
      })
      return {
        players, balls, tick: document.querySelector('#seek').valueAsNumber,
        score: document.querySelector('#score').textContent,
        period: document.querySelector('#period').textContent,
      }
    })
    assert.equal(shot.tick, tick)
    assert.equal(shot.period, period)
    pictures.set(tick, shot)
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
        const position = camera.position.toArray().join()
        if (!views.has(position)) views.set(position, new Set())
        views.get(position).add(o.skeleton)
      }
    })
  })
  for (const camera of ['Touchline', 'Broadcast', 'Tactical']) {
    await page.selectOption('#camera', camera)
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  const views = await page.evaluate(() => [...window.views.values()].map(rigs => rigs.size))
  assert.equal(views.length, 3, 'Expected three different rendered camera positions')
  assert.equal(views.at(-1), 22, 'Tactical view must draw 22 independent rigs')
  assert.equal(await seek.inputValue(), '0', 'Changing camera advanced the paused match')

  await seek.fill(String(inspectAt))
  await picture(inspectAt, '1H')
  await page.click('#inspect-toggle')
  const ids = await page.locator('#player option').evaluateAll(options => options.map(o => o.value))
  assert.equal(ids.length, 22)
  for (const id of ids) {
    await page.selectOption('#player', id)
    inspected.set(id, await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const marker = document.querySelector('#overlay circle')
      return {
        point: [marker.getAttribute('cx'), marker.getAttribute('cy')].join(),
        role: document.querySelector('#role').textContent,
        action: document.querySelector('#readout strong').textContent,
        reason: document.querySelector('#readout p').textContent,
      }
    }))
  }
  const highlights = new Set([...inspected.values()].map(info => info.point))
  assert.equal(highlights.size, 22, 'Expected 22 distinct highlights')
  await page.click('#close')
  await page.click('#back')
  await picture(inspectAt - 10 * TICK_HZ, '1H')

  if (full) {
    await ready(finish)
    // At high speed a single frame can span both crossing and placement.
    // Check an actual goal if one happened, without requiring a certain result.
    const goal = await page.evaluate(() => window.recording.events.find(e => e.kind === 'goal'))
    if (goal) {
      const cut = Math.ceil(goal.time * TICK_HZ - 1e-9)
      await page.selectOption('#camera', 'Touchline')
      await page.selectOption('#speed', '8')
      await seek.fill(String(cut - TICK_HZ))
      await page.click('#play')
      await page.waitForFunction(t => document.querySelector('#seek').valueAsNumber >= t, cut)
      const crossing = await page.evaluate(() => ({
        ball: window.world.getObjectByName('Match ball').position.toArray(),
        label: document.querySelector('#announcement').textContent,
        score: document.querySelector('#score').textContent,
      }))
      assert(Math.hypot(crossing.ball[0] - goal.position.x, crossing.ball[2] - goal.position.y) < .001,
        'The line crossing disappeared before the restart')
      assert(crossing.label.includes(fixture.teams[goal.team].short))
      assert.equal(crossing.score, goal.team ? '0 - 1' : '1 - 0')
      await page.waitForFunction(t => document.querySelector('#seek').valueAsNumber > t, cut)
      await page.click('#play')
    }
    await seek.fill(String(finish / 2 - 1))
    await page.click('#play')
    await page.waitForFunction(() => document.querySelector('#period').textContent === 'HT')
    await picture(finish / 2, 'HT')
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
  assert.deepEqual(workers, ['/src/eleven/worker.ts'])
  recording = await page.evaluate(() => window.recording)
}, { width: 1280, height: 800 })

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

function checkInspector({ players, intents }) {
  assert.deepEqual(new Set(inspected.keys()), new Set(players.map(p => p.id)))
  for (const [i, p] of players.entries()) {
    const team = fixture.teams[p.team]
    const role = team.plan.roles.find(r => r.number === p.number)
    const info = inspected.get(p.id)
    assert(info.role.startsWith(team.name + ' / ' + role.duty.replace('-', ' ') + ' / '), p.id)
    assert.equal(info.action.toLowerCase(), intents[i].action, p.id)
    assert(info.reason.startsWith(intents[i].reason), p.id)
  }
}

const changes = [], hits = []
let index = 0, last
for (const { frame, events, frameHits, changes: commands } of match(fixture, { seconds: recording.end / TICK_HZ })) {
  if (pictures.has(frame.tick)) checkPicture(frame, pictures.get(frame.tick))
  if (frame.tick === inspectAt) checkInspector(frame)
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
console.log('11v11 seed', fixture.seed, 'matched Node', process.version, 'through tick', recording.end,
  { events: index, changes: changes.length, impacts: hits.length })

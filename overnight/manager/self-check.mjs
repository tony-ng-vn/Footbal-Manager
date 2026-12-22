// Run the actual embedded program without a browser. This small DOM substitute
// checks state, SVG geometry and events. It cannot check fonts or CSS layout.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'

const directory = process.argv[2] ?? '.'
const html = readFileSync(join(directory, 'One instruction.html'), 'utf8')
const evidence = JSON.parse(readFileSync(join(directory, 'evidence.json')))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const json = x => JSON.parse(JSON.stringify(x))
const same = (a, b) => assert.deepEqual(json(a), json(b))
assert.equal(hash(html), evidence.html, 'edited HTML')
assert.equal(Buffer.byteLength(html), evidence.bytes)
assert(!/[^\x00-\x7f]/.test(html))
assert(!/<(?:img|a|link|script|video|source)\b[^>]*\b(?:href|src)=|@import|url\(|\b(?:fetch|WebSocket|Worker|XMLHttpRequest)\b/.test(html))
const payload = html.match(/<script id="recording" type="application\/json">([\s\S]*?)<\/script>/)[1]
const program = html.match(/<script>\n([\s\S]*?)<\/script>/)[1]
assert.equal(html.match(/<script\b/g).length, 2)
const dom = new Map(), listeners = new Map()
let width = 545, height = 276, callback, requests = 0
function element(tag) {
  const classes = new Set()
  return {
    tagName: tag.toUpperCase(), children: [], attributes: {}, style: {}, value: '',
    get clientWidth() { return width },
    get clientHeight() { return height },
    set innerHTML(value) { this.markup = value; this.children = [] },
    get innerHTML() { return this.markup },
    setAttribute(k, v) { this.attributes[k] = String(v) },
    removeAttribute(k) { delete this.attributes[k] },
    classList: { contains: k => classes.has(k), toggle: (k, v) => v ? classes.add(k) : classes.delete(k) },
    append(el) { this.children.push(el) },
    replaceChildren() { this.children = [] },
    click() { if (!this.disabled) this.onclick() }
  }
}
for (const [, tag, id] of html.split('<script id="recording"')[0].matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"/g)) {
  assert(!dom.has(id), 'duplicate id ' + id)
  dom.set(id, element(tag))
}
const el = id => { assert(dom.has(id), 'unknown id ' + id); return dom.get(id) }
dom.set('recording', { textContent: payload })
el('speed').value = html.match(/<option value="([^"]+)" selected>/)[1]
const events = { addEventListener: (name, fn) => listeners.set(name, fn) }
const document = { ...events, createElement: element, getElementById: el }
const context = { document, window: events, atob,
  requestAnimationFrame(fn) { callback = fn; return ++requests },
  cancelAnimationFrame() { callback = undefined } }
const app = runInNewContext(program + `
({ state: () => ({ play, time, active, mode }), camera, drawPitch, snapshot, stepTick, advance })`, context)
const state = app.state
const text = id => el(id).textContent
const click = id => el(id).click()
const frame = now => { const f = callback; callback = undefined; assert(f); f(now) }
function key(key, tagName = 'BODY') {
  let handled = false
  listeners.get('keydown')({ key, target: { tagName }, preventDefault() { handled = true } })
  return handled
}
assert(el('notice').hidden)
const tabs = el('cases').children
assert.equal(tabs.length, 3)
const metrics = { samples: 0, views: 0, contacts: 0, eventSeeks: 0, chronologicalSeeks: 0,
  compactLabels: 0, contactLabels: 0, minimumMarginPx: Infinity, mapChecks: 0, playbackStops: 0,
  playbackRuns: 0, descriptions: [] }
const sizes = [[142, 177], [176, 199], [225, 240], [294, 200], [329, 216], [365, 222],
  [420, 235], [458, 200], [545, 276], [565, 223], [565, 330]]
const invalid = /NaN|undefined|Infinity|Object object/
for (const [i, tab] of tabs.entries()) {
  tab.click()
  const { play, time, active } = state()
  const record = JSON.parse(payload)[i], proof = evidence.cases[i]
  assert.equal(hash(JSON.stringify(record)), proof.clip, 'changed clip')
  for (const key of ['actor', 'seed', 'team', 'key', 'from', 'to', 'first', 'benefits']) same(record[key], proof[key])
  assert.equal(time, play.choice)
  assert(!active)
  assert.equal(el('choice').attributes['aria-pressed'], 'true')
  assert.equal(play.roster.length, 22)
  const expected = play.first.intent
  metrics.descriptions.push([text('headline'), text('intent0'), text('intent1'), text('read0'), text('read1')])
  for (const [j, side] of play.sides.entries()) {
    assert.equal(play.streams[j], proof.branches[j].stream)
    assert.equal(side.views.length, play.end - play.start + 1)
    assert.equal(side.samples.length, proof.checks[j].live)
    metrics.samples += side.samples.length
    metrics.views += side.views.length
    metrics.contacts += side.contacts.length
    const pair = side.contacts.filter(e => e.decisionTick >= expected).slice(0, 2)
    same(pair, proof.branches[j].contacts)
    assert.equal(el('contacts' + j).children.length, 2)
    assert.equal(el('events' + j).children.length, side.events.length)
    for (const [k, e] of pair.entries()) {
      const b = el('contacts' + j).children[k]
      b.click()
      assert.equal(state().time, e.time)
      assert.equal(text('clock'), e.time.toFixed(5) + ' s', 'clock must agree with the chosen contact label')
      assert(b.classList.contains('sel'))
      assert.equal(state().active, false)
      assert(el('map' + j).innerHTML.includes('data-ball="actual"'))
      const name = play.roster.find(p => p.id === e.player).name.split(' ').at(-1)
      for (const [w, h] of sizes) {
        const cam = app.camera(play, e.time, 'focus', w, h)
        const svg = app.drawPitch(play, side, e.time, 'focus', w, h, cam)
        assert(svg.includes('data-runner="' + e.player + '"'))
        assert(svg.includes('>' + name + '</text>'), 'missing impact name ' + name + ' at ' + w)
        metrics.contactLabels++
      }
      for (const [m, other] of play.sides.entries()) {
        const scene = app.snapshot(play, other, e.time)
        assert(scene.time <= e.time && e.time - scene.time < 1 / play.rate + 1e-12)
        assert(scene.ballTime <= e.time)
        if (m === j) same(scene.ball, e.position)
      }
      click('prev')
      assert(state().time < e.time)
      click('choice')
    }
    for (const [k, e] of side.events.entries()) {
      const entry = el('events' + j).children[k]
      entry.click()
      if (e.kind !== 'control') assert(entry.innerHTML.includes('ball ' + e.speed.toFixed(2) + ' m/s'))
      else assert(!entry.innerHTML.includes('m/s'))
      assert.equal(state().time, e.time)
      assert(el('events' + j).children[k].classList.contains('sel'))
      metrics.eventSeeks++
    }
    // The private view must work even when *no* full-scene data is supplied.
    const missing = json(side.views)
    const v = missing[expected - play.start]
    const absent = play.roster.findIndex(p => p.id === play.nearest.id)
    v.tracks[absent] = null
    v.ball = null
    const isolated = { ...play, sides: undefined, nearest: undefined }
    const cam = app.camera(isolated, time, 'private', width, height)
    const svg = app.drawPitch(isolated, { views: missing }, time, 'private', width, height, cam)
    assert(!svg.includes('data-ball='))
    assert(!svg.includes('data-runner="' + play.nearest.id + '"'))
    assert(!invalid.test(svg))
    for (const e of side.contacts) {
      const scene = app.snapshot(play, side, e.time)
      same(scene.ball, e.position)
      const earlier = app.snapshot(play, side, e.time - 1e-7)
      assert(earlier.ballTime < e.time)
      assert(side.trail.some(p => p.time === e.time && p.x === e.position.x && p.y === e.position.y))
    }
  }
  click('choice')
  if (i === 0) {
    assert.match(text('read0'), /Reed seen now/)
    assert.match(text('read1'), /Beck last seen 0.60 s ago/)
    assert.match(text('intent0'), /Pass toward Reed/)
    assert.match(text('intent1'), /Set up a pass to Beck/)
    assert(text('effect').includes('Reed falls by 0.70'))
    assert(text('effect').includes('Beck rises by 0.18'))
  }
  if (i === 1) {
    assert.match(text('motion0'), /2.94 m/)
    assert.match(text('motion1'), /2.61 m/)
    assert(el('effect').hidden)
  }
  if (i === 2) assert(text('effect').includes('Reis rises by 0.45'))
  for ([width, height] of sizes) {
    listeners.get('resize')()
    for (const [j, side] of play.sides.entries()) {
      const svg = el('map' + j).innerHTML
      assert(!invalid.test(svg))
      if (i === 0) {
        const target = width < 285 ? (j ? 'H8' : 'H2') : (j ? 'H8 Beck' : 'H2 Reed')
        assert(svg.includes(target), 'missing target label at ' + width + ' px on side ' + j)
        metrics.compactLabels++
      }
      for (const t of play.times) {
        const sample = app.snapshot(play, side, t)
        const cam = app.camera(play, t, 'focus', width, height)
        for (const p of [sample.players[play.actorIndex], sample.ball]) {
          const margin = Math.min(width / 2 - Math.abs(p.x - cam.x) * cam.scale,
            height / 2 - Math.abs(p.y - cam.y) * cam.scale)
          metrics.minimumMarginPx = Math.min(metrics.minimumMarginPx, margin)
          assert(margin >= 20)
        }
        metrics.mapChecks++
      }
    }
  }
  click('full')
  assert.equal(el('map0').innerHTML.split('data-runner=').length - 1, 22)
  click('private')
  for (const [j, s] of play.sides.entries()) {
    const v = s.views[expected - play.start]
    const svg = el('map' + j).innerHTML
    assert.equal(svg.split('data-runner=').length - 1, 1 + v.tracks.filter(Boolean).length)
    assert(!svg.includes('data-ball="actual"'))
  }
  el('sightLog').open = true
  el('sightLog').ontoggle()
  assert(el('sight0').innerHTML.includes('tick ' + expected))
  el('sightLog').open = false
  el('contacts0').children[0].click()
  assert.equal(state().mode, 'focus')
  click('choice')
  click('prev')
  assert.equal(state().time, (expected - 1) / play.hz)
  click('next')
  assert.equal(state().time, play.choice)
  assert(!key('ArrowRight', 'INPUT'))
  assert(!key(' ', 'BUTTON'))
  assert(!key(' ', 'SELECT'))
  assert(key('ArrowLeft'))
  assert.equal(state().time, (expected - 1) / play.hz)
  assert(key('ArrowRight'))
  assert.equal(state().time, play.choice)
  assert(key(' ') && state().active)
  assert(key(' ') && !state().active)
  assert(key('End'))
  assert.equal(state().time, play.hi)
  assert(el('next').disabled)
  click('play')
  assert(state().active && state().time === play.lo)
  assert(key('Home'))
  assert(!state().active && el('prev').disabled)
  click('rewind')
  assert.equal(state().time, play.lo)
  click('play')
  frame(1)
  const lead = new Set(play.sides.flatMap(s => s.contacts.map(e => e.time)).filter(t => t > play.lo && t < play.choice))
  for (let k = 0; k <= lead.size && state().active; k++) frame(15000 + k * 16)
  assert.equal(state().time, play.choice)
  assert(!state().active)
  metrics.playbackStops++
  const early = play.sides.flatMap(s => s.contacts.filter(e => e.decisionTick >= expected).map(e => e.time))
  const first = Math.min(...early)
  const later = play.times.find(t => t > first)
  el('scrub').value = play.times.indexOf(later)
  el('scrub').oninput()
  const which = play.sides.findIndex(s => s.contacts.some(e => e.time === first))
  assert(el('contacts' + which).children[0].classList.contains('sel'), 'latest contact must remain visible')
  click('choice')
  click('play')
  frame(15001)
  frame(15041)
  assert(state().time > play.choice)
  const before = state().time
  el('speed').value = '1'
  el('speed').onchange()
  frame(15077)
  assert.equal(state().time, before)
  document.hidden = true
  listeners.get('visibilitychange')()
  assert(!state().active && !callback)
  document.hidden = false
  el('speed').value = '.25'
  for (const k of [play.times.length - 1, 0, play.times.indexOf(play.choice)]) {
    el('scrub').value = k
    el('scrub').oninput()
    assert.equal(state().time, play.times[k])
  }
  // At high playback speed no contact after the choice may be skipped.
  let cursor = play.choice
  const visited = new Set()
  while (cursor < play.hi) {
    const step = app.advance(play, cursor, play.hi)
    assert(step.time > cursor)
    cursor = step.time
    visited.add(cursor)
    metrics.chronologicalSeeks++
  }
  for (const s of play.sides) for (const e of s.contacts) if (e.time > play.choice) assert(visited.has(e.time))
  // Exercise the page's real animation callback at every speed. Include a
  // long stall and small frames, and start at the first different request.
  for (const speed of ['.1', '.25', '.5', '1']) {
    el('speed').value = speed
    click('choice')
    click('play')
    let now = 20000, n = 0
    const seen = new Set()
    while (state().active) {
      frame(now)
      assert(seen.size < play.times.length && n < 500)
      seen.add(state().time)
      now += [16, 67, 33, 900, 2000][n++ % 5]
    }
    assert.equal(state().time, play.hi)
    assert(!callback)
    for (const t of visited) assert(seen.has(t))
    metrics.playbackRuns++
  }
  el('speed').value = '.25'
}
assert.equal(hash(JSON.stringify(JSON.parse(payload))), hash(payload))
console.log(JSON.stringify({ status: 'pass', coverage: 'offline Node VM and SVG, no browser layout or GPU',
  html: evidence.html, bytes: evidence.bytes, ...metrics }, null, 2))

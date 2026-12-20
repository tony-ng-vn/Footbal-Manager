// Presentation after measurement only. No colours, identities or absolute
// positions from these spectator snapshots are inputs to the paired decisions.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeSensor } from '../../../src/small-match/perception/sight.ts'
import { load, width } from './recording.ts'
import { image, observer } from './sightings.ts'

const data = load(process.argv[2])
const report = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const point = p => [p.x, p.y].map(n => Number(n.toFixed(4)))

// Measure the aperture of this pinned sensor with one probe and no blockers.
// The drawn sector is its angular limit. The recorded image decides visibility.
function aperture(raw, offset) {
  let lo = 0, hi = Math.PI
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2, theta = raw.self.facing + mid
    const probe = { ...raw.others[0], x: raw.self.x + Math.cos(theta), y: raw.self.y + Math.sin(theta) }
    if (makeSensor(undefined, offset)({ ...raw, others: [probe] }).others.length) lo = mid
    else hi = mid
  }
  return Number(lo.toFixed(5))
}

function clip(example) {
  const { tick, observer: id, runner, original, altered, metres } = example
  const f = data.frames[tick]
  const self = f.players.find(p => p.id === id)
  const offset = width(data, self), read = observer(offset)
  const at = t => data.frames[t].players.find(p => p.id === id)
  for (let i = 0; i < tick; i++) read(image(data.frames[i], at(i)))
  const raw = image(f, self)
  const { view, gaps } = read(raw)
  const { kept, missed } = gaps.find(g => g.kept.id === runner)
  const state = (p, decision) => {
    assert.ok(p)
    const last = tick - Math.round(p.age * data.hz)
    const seen = data.frames[last].players.find(q => q.id === p.id)
    return { age: p.age, last: point(seen), estimate: point(p), goal: point(decision.target),
      action: decision.action, reason: decision.reason }
  }
  const visible = new Set(view.others.filter(q => !q.age).map(q => q.id))
  return { tick, seconds: tick / data.hz, id, runner, metres, blocked: example.hiddenAt.blockers ?? [],
    body: self.facing, half: aperture(raw, offset), ball: point(f.ball),
    players: f.players.map(p => [p.id, ...point(p), Number(visible.has(p.id))]),
    variants: [state(kept, original), state(missed, altered)] }
}

const { first, reference, largest, gaps } = report
const next = largest.next
assert.ok(next.identical)
assert.equal(next.metres, 0)
assert.equal(next.original, next.altered)
const f = data.frames[next.tick]
const agreed = f.intents[f.players.findIndex(p => p.id === largest.observer)]
assert.equal(agreed.action, next.original)
const moments = [largest, { ...largest, tick: next.tick, original: agreed, altered: agreed,
  metres: 0, hiddenAt: next.hiddenAt }, reference, first].map(clip)
const info = { pitch: data.config.pitch, gaps, moments }
console.log(JSON.stringify(info).replaceAll('<', '\\u003c'))

// Offline counterfactual. Run with node --experimental-test-module-mocks.
// Use the actual match twice. The omission is confined to this process and
// never becomes a gameplay setting or a separate version of the controller.
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { TICK_HZ } from '../src/types.ts'
import * as sight from '../src/small-match/perception/sight.ts'

const { values } = parseArgs({ options: {
  seed: { type: 'string' }, tick: { type: 'string' }, observer: { type: 'string' }, hide: { type: 'string' },
} })
const seed = Number(values.seed), tick = Number(values.tick)
const { observer, hide } = values
if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff ||
    !Number.isSafeInteger(tick) || tick < 0 || !observer || !hide || observer === hide)
  throw new Error('Supply --seed, --tick, --observer and --hide with two different player IDs.')

// Feed the unchanged sensor all but one runner for a single observation.
// Removing an occluder could also reveal someone else, so reject that case
// below. The sensor retains its own earlier track, including any uncertainty.
let mask = false, omissions = 0
mock.module('../src/small-match/perception/sight.ts', { namedExports: {
  ...sight,
  makeSensor(...args) {
    const look = sight.makeSensor(...args)
    return scene => {
      if (!mask || scene.tick !== tick || scene.self.id !== observer) return look(scene)
      omissions++
      return look({ ...scene, others: scene.others.filter(p => p.id !== hide) })
    }
  },
} })
const { match, reference } = await import('../src/eleven/match.ts')
const seconds = Math.min(tick / TICK_HZ + 4, 2 * reference(seed).halfSeconds)
if (tick >= seconds * TICK_HZ) throw new RangeError('Choose a tick before full time.')

function trial(obscure) {
  const eyes = new Map(), contacts = []
  const simulation = match(reference(seed), { seconds, observe(view) {
    if (view.tick === tick) eyes.set(view.self.id, view)
  } })
  function next() {
    mask = obscure
    const sample = simulation.next().value
    if (sample.frame.tick > tick) for (const e of sample.events) {
      if (e.kind === 'strike' || (e.player && e.player !== contacts.at(-1)?.player)) contacts.push(e)
    }
    return sample
  }
  return { next, eyes, contacts }
}

const normal = trial(false), withheld = trial(true)
const first = {}
let atDecision
for (let t = 0; t <= Math.round(seconds * TICK_HZ); t++) {
  const a = normal.next(), b = withheld.next()
  if (t < tick) {
    assert(equal(a, b), 'Match diverged before omission at tick ' + t)
    continue
  }
  const x = a.frame, y = b.frame, i = x.players.findIndex(p => p.id === observer)
  if (t === tick) {
    assert.equal(omissions, 1, 'Expected one observation by ' + observer)
    const before = normal.eyes.get(observer), after = withheld.eyes.get(observer)
    const track = v => v.others.find(p => p.id === hide)
    assert.equal(track(before)?.age, 0, 'The observer did not see this player on this tick')
    const rest = v => ({ ...v, others: v.others.filter(p => p.id !== hide) })
    assert.deepEqual(rest(after), rest(before), 'Omission affected another sighting')
    for (const [id, view] of normal.eyes) if (id !== observer) assert.deepEqual(withheld.eyes.get(id), view)
    const exceptObserver = sample => ({ ...sample,
      frame: { ...sample.frame, intents: sample.frame.intents.filter((_, n) => n !== i) } })
    assert.deepEqual(exceptObserver(b), exceptObserver(a))
    atDecision = { rememberedAge: track(after)?.age ?? null, normal: x.intents[i], withheld: y.intents[i] }
  }
  if (!equal(x.intents[i], y.intents[i])) first.intent ??= t
  if (!equal(x.players, y.players)) first.players ??= t
  if (!equal(x.ball, y.ball)) first.ball ??= t
  if (!equal(a.events, b.events)) first.events ??= t
}
assert.equal(omissions, 1, 'Expected only one masked sample')
console.log(JSON.stringify({ seed, tick, observer, hide, seconds, atDecision, first,
  normal: normal.contacts, withheld: withheld.contacts }, null, 2))

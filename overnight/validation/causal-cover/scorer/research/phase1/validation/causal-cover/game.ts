import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Fixture, MatchSample } from '../../../../src/eleven/match.ts'
import type { Belief, Brain, Intent, MatchEvent, MatchFrame, Sight } from '../../../../src/small-match/model.ts'
import { gap } from '../motion.ts'

export const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const source = (name: string) => pathToFileURL(resolve('src', name + '.ts')).href
const matchURL = source('eleven/match'), decisions = source('eleven/decisions')
const sightURL = source('small-match/perception/sight')
const tag = '?private-cover'
const copies = new Set([decisions, source('small-match/player'), sightURL])
type Factory = typeof import('../../../../src/eleven/decisions.ts').squadBrain
type Play = (f: Fixture, options: { seconds: number, brain: Factory }) => Generator<MatchSample>

// Only the four tagged modules are private copies. Route one factory through
// the normal match, and let one ball update miss the normal sensor's cache.
// The ball supplied by the engine is never displaced or replaced in play.
async function instrument() {
  const edits = new Map([
    [matchURL, ['=> squadBrain(team,', '=> (options.brain ?? squadBrain)(team,']],
    [sightURL, ['else if (visible(raw)) {', 'else if (visible(raw) && !raw.omitUpdate) {']]
  ])
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      const result = next(specifier, context)
      if (context.parentURL?.endsWith(tag) && copies.has(result.url)) return { ...result, url: result.url + tag }
      return result
    },
    load(url, context, next) {
      const base = url.slice(0, -tag.length)
      const pair = url.endsWith(tag) && edits.get(base)
      if (!pair) return next(url, context)
      const text = readFileSync(new URL(base), 'utf8')
      assert.equal(text.split(pair[0]).length, 2, 'Unrecognised observation or match interface')
      edits.delete(base)
      return { shortCircuit: true, format: 'module-typescript', source: text.replace(pair[0], pair[1]) }
    }
  })
  try {
    const { match }: { match: Play } = await import(matchURL + tag)
    const { squadBrain }: { squadBrain: Factory } = await import(decisions + tag)
    assert.equal(edits.size, 0, 'A required instrumentation site was not loaded')
    return { match, squadBrain }
  } finally { hooks.deregister() }
}

const { match, squadBrain } = await instrument()
export { squadBrain, omit }
export const { reference }: typeof import('../../../../src/eleven/match.ts') = await import(matchURL)
export const { motor }: typeof import('../../../../src/small-match/movement.ts') = await import(source('small-match/movement'))
const { TICK_HZ } = await import(source('types'))
const { copyIntent }: typeof import('../../../../src/small-match/model.ts') = await import(source('small-match/model'))
const { substeps } = await import(source('small-match/engine'))
assert.equal(TICK_HZ, 20)
assert.equal(substeps, 6)

type Input = Omit<Sight, 'others'>
export type Omission = { tick: number, hide: string, affiliation?: boolean }
function omit(s: Sight, mask?: Omission): Sight {
  if (mask?.tick !== s.tick) return s
  if (mask.affiliation) {
    // A one-observation dependency test. No team changes in the game.
    return { ...s, others: s.others.map(p => p.id === mask.hide ? { ...p, team: s.self.team } : p) }
  }
  if (mask.hide === 'ball') {
    const ball = { ...s.ball, omitUpdate: true }
    return { ...s, ball }
  }
  return { ...s, others: s.others.filter(p => p.id !== mask.hide) }
}

export type Fork = { id: string, tick: number, arm: 'hold' | 'stand' | 'miss' | 'renamed' }

function send(fork: Fork | undefined, s: Sight, computed: Intent, prior?: Intent) {
  if (!fork || s.self.id !== fork.id || s.tick < fork.tick || fork.arm === 'miss') return computed
  if (fork.arm === 'stand') return stand(s.self)
  assert(prior && prior.swing === 0, 'Only freeze a previous off-ball movement')
  return fork.arm === 'renamed' ? { ...prior, action: 'press' as const } : prior
}
export function record(fixture: Fixture, last = 1200, fork?: Fork) {
  const inputs: Input[][] = [], frames: MatchFrame[] = [], events: MatchEvent[] = []
  const changes: MatchSample['changes'][] = [], batches: MatchEvent[][] = []
  const hash = createHash('sha256')
  let prior: Intent | undefined, first: Intent | undefined, view: Belief | undefined
  const brain: Factory = (team, home, pitch, plan, abilities, _, offside) => {
    const watch = (v: Belief) => {
      if (v.self.id === fork?.id && v.tick === fork.tick) view = v
    }
    const make = squadBrain(team, home, pitch, plan, abilities, fork && watch, offside)
    return () => {
      const decide = make()
      return s => {
        // Every simultaneous self is also someone else's unfiltered "other".
        // Keep one copy per player, including the engine's private touch flags.
        const { others: _others, ...input } = s
        ;(inputs[s.tick] ??= []).push(input)
        const focal = fork && fork.id === s.self.id
        const wanted = decide(focal && fork.arm === 'miss' ? omit(s, { tick: fork.tick, hide: 'ball' }) : s)
        if (!focal) return wanted
        if (s.tick < fork.tick) return prior = wanted
        if (s.tick === fork.tick) first = wanted
        return send(fork, s, wanted, prior)
      }
    }
  }
  for (const sample of match(fixture, { seconds: last / 20, brain })) {
    const { frame: f, events: batch } = sample
    assert.equal(f.tick, frames.length)
    assert.equal(sample.period, 1)
    assert.equal(inputs[f.tick].length, 22)
    assert.equal(f.players.length, 22)
    assert(inputs[f.tick].every(({ self: p }, i) => p.id === f.players[i].id &&
      p.id === inputs[0][i].self.id && Number.isFinite(p.x + p.y + p.vx + p.vy + p.facing)))
    assert(Number.isFinite(f.ball.x + f.ball.y + f.ball.z))
    frames.push(f)
    changes.push(sample.changes)
    batches.push(batch)
    events.push(...batch)
    hash.update(JSON.stringify([f.tick, f.ball, f.players, f.restart, f.score, batch]))
  }
  assert.equal(frames.length, last + 1)
  return { fixture, inputs, frames, changes, events, batches, digest: hash.digest('hex'), first, view, fork }
}

export type Tape = ReturnType<typeof record>
export const stand = (p: Sight['self']): Intent => ({ target: { x: p.x, y: p.y }, facing: p.facing,
  swing: 0, action: 'hold', reason: 'Stationary request control.' })

// Warm a single real brain on the recorded simultaneous scenes. Never ask
// the frame renderer to reconstruct memory, the ball velocity or touch flags.
export function read(tape: Tape, index: number, end: number, mask?: Omission) {
  const { fixture, inputs, frames, changes } = tape
  const team = frames[0].players[index].team, side = fixture.teams[team]
  const plan = structuredClone(side.plan), beliefs: Belief[] = [], intents: Intent[] = []
  const decide: ReturnType<Brain> = squadBrain(team, fixture.homeDirection, fixture.pitch, plan,
    new Map(side.roster.map(p => [p.number, p])), view => { beliefs[view.tick] = view }, fixture.offside)()
  for (let t = 0; t <= end; t++) {
    for (const change of changes[t]) if (change.team === team) plan[change.key] = change.after
    const others = inputs[t].filter((_, i) => index !== i).map(p => p.self)
    const s = { ...inputs[t][index], others }
    const fork = tape.fork?.id === s.self.id ? tape.fork : undefined
    const scene = fork?.arm === 'miss' ? omit(s, { tick: fork.tick, hide: 'ball' }) : s
    const request = send(fork, s, decide(omit(scene, mask)), fork && intents[fork.tick - 1])
    if (!mask || t < mask.tick) assert.deepEqual(copyIntent(request), frames[t].intents[index], 'Decision replay at ' + t)
    intents.push(request)
  }
  return { beliefs, intents }
}
export type Reading = ReturnType<typeof read>

export function movement(a: Intent, b: Intent) {
  const metres = gap(a.target, b.target), diff = a.facing - b.facing
  const radians = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)))
  return { metres, radians, changed: metres >= .1 || radians >= .05 }
}

export function contrast(tape: Tape, index: number, original: Reading, tick: number, hide: string, end: number) {
  const masked = read(tape, index, end, { tick, hide })
  const a = original.beliefs[tick], b = masked.beliefs[tick]
  const rest = (v: Belief) => hide === 'ball' ? { ...v, ball: null } :
    { ...v, others: v.others.filter(p => p.id !== hide) }
  const age = (v: Belief) => (hide === 'ball' ? v.ball : v.others.find(p => p.id === hide))?.age ?? null
  const isolated = age(a) === 0 && age(b) !== 0 && digest(rest(a)) === digest(rest(b))
  const changes = masked.intents.slice(tick).map((intent, i) => ({
    tick: tick + i, ...movement(original.intents[tick + i], intent)
  }))
  return { masked, isolated, originalAge: age(a), maskedAge: age(b), changes }
}

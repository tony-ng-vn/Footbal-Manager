// Full-match transfer of a single player's motor. The team still chooses the plan.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { simulate } from '../../../src/small-match/engine.ts'
import { play } from '../../../src/small-match/index.ts'
import { field, type Brain, type Belief, type Intent, type Replay, type Team } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { audit } from '../../small-match/evaluation/audit.ts'
import { finishAt, type Actor } from './policy.ts'

type Notice = (tick: number, plan: Intent, command: Intent, view: Belief) => void

// A separate factory per player keeps observations and command timing local.
export function player(actor: Actor, number: number, observe?: Notice): Brain {
  return () => {
    const standard = makeBrain(support)()
    let view: Belief
    const tactical = makeBrain(support, { observe: b => { view = b } })()
    let held: Intent | undefined, last = -Infinity, touching = false, closed = false
    return sight => {
      if (sight.self.number !== number) return standard(sight)
      const plan = tactical(sight)
      const aimed = !view.restart && view.ball && plan.aim?.x === (view.self.team ? -1 : 1) * field.length / 2
      if (!aimed) {
        held = undefined
        closed = false
        touching = false
        return plan
      }
      if (held && !touching && view.justTouched) closed = true
      touching = view.justTouched
      if (closed) return plan
      if (!held || view.tick - last >= 2) {
        held = finishAt(view, actor, plan.aim!)
        last = view.tick
      }
      observe?.(view.tick, plan, held, view)
      return held
    }
  }
}

export function onePlayer(seed: number, team: Team, number: number, actor: Actor, observe?: Notice) {
  const ordinary = makeBrain(support)
  const candidate = player(actor, number, observe)
  return simulate({ seed, motor, brains: team === 0 ? [candidate, ordinary] : [ordinary, candidate] })
}

export function loadActor(path: string, name: string) {
  type Fit = { actor: Actor, validation: number, seed: number, selected: number }
  const record = JSON.parse(readFileSync(path, 'utf8'))
  const fits: Fit[] = record[name]
  if (!(fits?.length > 0)) throw Error('Missing frozen motor')
  return fits.reduce((a, b) => b.validation > a.validation ? b : a)
}

type Trial = { seed: number, side: Team, number: number }
function describe(r: Replay, trial: Trial, auditReport: ReturnType<typeof audit>) {
  const { side, number } = trial
  const id = (side ? 'away-' : 'home-') + number
  const { goals, shots, openPasses, openDirect, turnovers } = auditReport.teams[side]
  const conceded = auditReport.teams[1 - side].goals
  const credit = r.events.filter(e => e.kind === 'goal' && e.team === side && e.player === id).length
  const attempts = r.events.filter(e => e.kind === 'strike' && e.action === 'shoot' && e.player === id).length
  return { margin: goals - conceded, goals, conceded, credit, attempts, shots, openPasses, openDirect, turnovers }
}

type Row = ReturnType<typeof describe>
const keys = ['margin', 'goals', 'conceded', 'credit', 'attempts', 'shots', 'openPasses', 'openDirect', 'turnovers'] as const
const empty = (): Row => Object.fromEntries(keys.map(k => [k, 0])) as Row
function estimate(delta: number[]) {
  const n = delta.length, mean = delta.reduce((a,b) => a+b,0) / n
  const half = 1.96 * Math.sqrt(delta.reduce((s,v) => s + (v-mean)**2, 0) / (n*(n-1)))
  const round = (x: number) => Math.round(x*10000) / 10000
  return { mean: round(mean), interval: n > 1 ? [round(mean-half), round(mean+half)] : null }
}

export function comparison(actor: Actor, first: number, count: number) {
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(count) || count < 1) throw Error('Expected a seed range')
  const game = empty(), learned = empty()
  const changes: Row[] = []
  let activated = 0, improved = 0, worsened = 0
  const errors: unknown[] = []
  const warnings: Record<string, number> = {}
  const check = (replay: Replay, label: string,
    intervention?: { side: Team, number: number, fromTick: number, throughTick: number }) => {
    const a = audit(replay)
    if (a.errors.length) errors.push({ seed: replay.seed, label, intervention, errors: a.errors, bounds: a.bounds })
    for (const w of a.warnings) {
      const key = label + '/' + w.code
      warnings[key] = (warnings[key] ?? 0) + 1
    }
    return a
  }
  for (let seed = first; seed < first + count; seed++) {
    const original = play(seed), reference = check(original, 'game')
    const again = seed === first || seed === first + count - 1
    if (again && !isDeepStrictEqual(original, play(seed))) throw Error('Game replay mismatch ' + seed)
    const number = 7 + seed % 3, difference = empty()
    for (const side of [0, 1] as const) {
      const trial = { seed, side, number }
      let onset = -1, last = -1
      const replay = onePlayer(seed, side, number, actor, (tick, plan, _, view) => {
        last = tick
        if (onset !== -1) return
        onset = tick
        const f = original.frames[tick]
        const index = f.players.findIndex(p => p.id === view.self.id)
        if (index < 0 || !isDeepStrictEqual(f.intents[index], plan)) {
          throw Error('Different initial plan ' + seed)
        }
      })
      if (onset >= 0) {
        activated++
        const a = original.frames[onset], b = replay.frames[onset]
        if (!isDeepStrictEqual([a.ball,a.players,a.boots,a.score], [b.ball,b.players,b.boots,b.score]))
          throw Error('Different state at first request ' + seed)
      } else if (!isDeepStrictEqual(original, replay)) throw Error('Unrequested match change ' + seed)
      if (again && !isDeepStrictEqual(replay, onePlayer(seed, side, number, actor)))
        throw Error('Motor replay mismatch ' + seed)
      const diagnostic = check(replay, 'candidate', { side, number, fromTick: onset, throughTick: last })
      const a = describe(original, trial, reference), b = describe(replay, trial, diagnostic)
      if (b.margin > a.margin) improved++
      if (b.margin < a.margin) worsened++
      for (const key of keys) {
        game[key] += a[key]
        learned[key] += b[key]
        difference[key] += (b[key] - a[key]) / 2
      }
    }
    changes.push(difference)
    if (changes.length % 32 === 0) console.error('audited openings', changes.length, 'of', count)
  }
  const effects = Object.fromEntries(keys.map(k => [k, estimate(changes.map(r => r[k]))]))
  return { first, count, teamMinutes: 2 * count, activated, improved, worsened,
    game, learned, effects, errors, warnings }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { first: { type: 'string', default: '1450' },
    count: { type: 'string', default: '24' }, file: { type: 'string' }, group: { type: 'string', default: 'match' } } })
  if (!values.file) throw Error('Use --file for the frozen study record')
  const model = loadActor(values.file, values.group)
  const result = comparison(model.actor, Number(values.first), Number(values.count))
  console.log(JSON.stringify({ model: [model.seed, model.selected], ...result }))
  if (result.errors.length) process.exitCode = 1
}

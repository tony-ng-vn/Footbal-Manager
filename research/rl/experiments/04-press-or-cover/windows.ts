// Registered windows: five seconds from every settled turnover, played from
// the same instant under each arm. The source minute is the hand-written
// team, so the baseline arm is the minute itself.
//
//   node windows.ts --panel usual|heldout --split train --offset 0 --count 64 [--policy name=weights.json] --out rows.jsonl
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { readRows } from '../../core/json-lines.ts'
import { parseArgs } from 'node:util'
import { panel3 } from '../../core/plans.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { chooser, type Chooser, type Params } from './choice.ts'
import { forcedOutcome, decisions, forceCover, forcePolicy, original, outcome, source, turnovers, TICK_HZ, type Outcome, type Side } from './lab.ts'

export const experiment = '04-press-or-cover'
export const bits = (o: Outcome) => [o.recovery, o.shot, o.forward, o.progress, o.goal, o.exposed, o.pressed].map(Number)
const base: Side = { label: 'baseline' }
export const heldOut: Side[] = panel3.heldOut.map(s => ({ label: s.label, profile: s.profile, attention: s.attention }))

export function measure(seed: number, panel: 'usual' | 'heldout', policies: Record<string, Chooser>, spans = [1, 5]) {
  const longest = Math.max(...spans) * TICK_HZ
  const fixtures = panel === 'usual' ? [{ sides: [base, base] as [Side, Side], only: undefined, opponent: 'baseline' }]
    : ([0, 1] as const).map(team => {
      const opponent = heldOut[seed % heldOut.length]
      return { sides: (team === 0 ? [base, opponent] : [opponent, base]) as [Side, Side], only: team, opponent: opponent.label }
    })
  return fixtures.map(({ sides, only, opponent }) => {
    const game = source(seed, sides)
    const { starts, late, superseded, recovered } = turnovers(game, only)
    const windows = starts.map(loss => {
      const path = original(game, loss.tick), src = outcome(game, loss, path)
      const arms: Record<string, number[]> = {}, first: Record<string, { dt: number, player: string, obs: number[] }> = {}
      const count: Record<string, number> = {}
      const eligible = decisions(game, loss.team, loss.tick, loss.tick + longest, path)
      for (const span of spans) {
        const ticks = span * TICK_HZ, made = ticks === longest ? eligible : eligible.filter(d => d.tick < loss.tick + ticks)
        count[span] = made.length
        if (made.length) first[span] = { dt: made[0].tick - loss.tick, player: made[0].player, obs: made[0].obs.map(x => +x.toFixed(4)) }
        // No eligible decision in the span: every arm is the source path.
        arms['cover@' + span] = bits(made.length ? forcedOutcome(game, loss, forceCover(loss.team, loss.tick, ticks)) : src)
        // A frozen checkpoint and its training round may be the same policy.
        const scored = new Map<Chooser, Outcome>()
        for (const [name, choose] of Object.entries(policies)) {
          let result = scored.get(choose)
          if (!result) {
            const changed = made.some(d => choose(d.obs))
            result = changed ? forcedOutcome(game, loss, forcePolicy(loss.team, loss.tick, ticks, choose)) : src
            scored.set(choose, result)
          }
          arms[name + '@' + span] = bits(result)
        }
      }
      // Noise floor: cover for a single 50 ms decision at the first eligible one, then play on as before.
      arms.blip = bits(eligible.length ? forcedOutcome(game, loss, forceCover(loss.team, eligible[0].tick, 1)) : src)
      return { tick: loss.tick, team: loss.team, count, first, src: bits(src), arms }
    })
    return { seed, panel, opponent, only, late, superseded, recovered, windows }
  })
}

if (import.meta.main) {
  const { values: v } = parseArgs({ options: { panel: { type: 'string', default: 'usual' }, split: { type: 'string', default: 'train' },
    offset: { type: 'string', default: '0' }, count: { type: 'string', default: '8' }, out: { type: 'string' },
    policy: { type: 'string', multiple: true }, spans: { type: 'string', default: '1,5' } } })
  const policies: Record<string, Chooser> = {}
  const byParams = new Map<string, Chooser>()
  for (const text of v.policy ?? []) {
    const [name, path] = text.split('=')
    const params = JSON.parse(readFileSync(path, 'utf8')) as Params | { modules: { params: Params }[] }
    const config = 'modules' in params ? params.modules[0].params : params
    const key = JSON.stringify(config)
    if (!byParams.has(key)) byParams.set(key, chooser(config)!)
    policies[name] = byParams.get(key)!
  }
  const list = seeds(experiment, v.split as Split, Number(v.count), Number(v.offset))
  // Resume: skip seeds already written.
  const done = new Set<number>()
  if (v.out && existsSync(v.out)) for await (const row of readRows<{ seed: number }>(v.out)) done.add(row.seed)
  if (v.out && !existsSync(v.out)) writeFileSync(v.out, '')
  const started = performance.now()
  let n = 0
  for (const seed of list) {
    if (done.has(seed)) continue
    const rows = measure(seed, v.panel as 'usual' | 'heldout', policies, v.spans!.split(',').map(Number))
    const text = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
    if (v.out) appendFileSync(v.out, text); else process.stdout.write(text)
    if (++n % 50 === 0) console.error(`${n}/${list.length - done.size} seeds, ${((performance.now() - started) / 1000).toFixed(0)} s`)
  }
  const used = process.cpuUsage()
  console.error(`done ${n} seeds in ${((performance.now() - started) / 1000).toFixed(1)} s, cpu ${((used.user + used.system) / 1e6).toFixed(1)} s`)
}

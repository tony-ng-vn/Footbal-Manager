// Experiment 07's finishing drill behind the same JSON-lines protocol as its own worker, with one
// more measurement on each direct goal: how close the untouched ball passed the keeper's centre.
// The engine lets a ball meet boots only, so a goal can pass through the disc his body stands on.
// Research only. Ops: run, record, summarize, chance, spec.
import { createInterface } from 'node:readline'
import { summarize, summarizeColumns, verdict } from '../../core/stats.ts'
import { budget, chance, conditions, episode, record, type Arm, type Options } from '../07-finishing-vs-keeper/drill.ts'
import { disc, passed } from './trace.ts'

const FORWARD = 'home-9'

export function play(seed: number, arm: Arm, options: Options) {
  const r = episode(seed, arm, options)
  if (!r.direct) return { ...r, through: 0, lofted: 0 }
  // Play the same chance again with frames. A recording runs on a little after the goal, so only the goal is compared.
  const again = episode(seed, arm, { ...options, frames: true, collect: false })
  if (again.direct !== 1 || again.seconds !== r.seconds) throw new Error(`Chance ${seed} did not replay`)
  const { frames, events } = again.replay!
  const last = events.findLast(e => e.player === FORWARD && (e.kind === 'strike' || e.kind === 'touch') && e.time <= r.seconds + 1e-9)!
  const near = passed(frames, events, last.time)
  return { ...r, keeperGap: +near.gap.toFixed(3), through: near.gap < disc ? 1 : 0, lofted: near.lofted ? 1 : 0 }
}

if (import.meta.main) {
  const write = (data: unknown) => new Promise<void>(done => process.stdout.write(JSON.stringify(data) + '\n', () => done()))
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue
    let id: unknown
    try {
      const q = JSON.parse(line)
      id = q.id
      const started = process.cpuUsage()
      const result = q.op === 'run' ? (q.seeds as number[]).map(seed => play(seed, q.arm, q.options))
        : q.op === 'record' ? record(q)
        : q.op === 'summarizeColumns' ? summarizeColumns(q.columns).map(s => ({ ...s, verdict: verdict(s) }))
        : q.op === 'summarize' ? (s => ({ ...s, verdict: verdict(s) }))(summarize(q.diffs))
        : q.op === 'chance' ? chance(q.seed, typeof q.condition === 'string' ? conditions[q.condition] : q.condition)
        : q.op === 'spec' ? { budget, disc }
        : (() => { throw new Error('Unknown op ' + q.op) })()
      const used = process.cpuUsage(started)
      await write({ id, result, ms: (used.user + used.system) / 1000 })
    } catch (error) {
      await write({ id, error: error instanceof Error ? error.stack ?? error.message : String(error) })
    }
  }
}

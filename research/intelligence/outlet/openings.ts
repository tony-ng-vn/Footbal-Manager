import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Belief, Intent, MatchEvent, MatchFrame, Runner } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { audit, type Recording } from './record.ts'
import { qualify } from './outlet.ts'

// Compare the fields used in the audit, including invisible and stale tracks.
// This does not attempt to infer internal contact memory from a replay.
export function sightLog() {
  let count = 0
  const hash = createHash('sha256')
  function runner(p: Runner & { age?: number }) {
    return [p.id, p.team, p.number, p.keeper, p.x, p.y, p.vx, p.vy, p.facing, p.age]
  }
  return {
    observe(view: Belief, plan: Intent) {
      const { tick, self, others, ball, restart } = view
      hash.update(JSON.stringify([tick, runner(self), others.map(runner), ball, restart,
        plan.action, plan.swing, plan.facing, plan.aim, qualify(view, plan)]))
      count++
    },
    get count() { return count },
    digest: () => hash.digest('hex'),
  }
}

type Fixture = Recording['config']
type Match = (config: Fixture, options: { seconds: number, observe?: ReturnType<typeof sightLog>['observe'] }) =>
  Iterable<{ frame: MatchFrame, events: MatchEvent[] }>

function verify(config: Fixture, match: Match) {
  const seconds = 60
  const live = sightLog(), replayed = sightLog()
  const frames = [], events = []
  const recorded = createHash('sha256'), plain = createHash('sha256')
  for (const sample of match(structuredClone(config), { seconds, observe: live.observe })) {
    recorded.update(JSON.stringify(sample))
    frames.push(sample.frame)
    events.push(...sample.events)
  }
  assert.equal(frames.length, seconds * TICK_HZ + 1)
  assert.equal(live.count, frames.length * 22)
  // Check the observer has no effect on the teams, decisions, ball or officials.
  for (const sample of match(structuredClone(config), { seconds })) plain.update(JSON.stringify(sample))
  const matchHash = recorded.digest('hex')
  assert.equal(matchHash, plain.digest('hex'), 'Observer changed the match')
  const data = { config, seed: config.seed, hz: TICK_HZ, frames, events }
  const report = audit(JSON.parse(JSON.stringify(data)), replayed.observe)
  const sightHash = live.digest()
  assert.equal(replayed.count, live.count)
  assert.equal(replayed.digest(), sightHash, 'Reconstructed views differ from the live observer')
  return { observations: live.count, matchHash, sightHash, ...report }
}

if (import.meta.main) {
  const source = process.argv[2]
  if (!source) throw Error('Supply the inspected 11v11 source directory, independent of the recording')
  const { match, reference } = await import(pathToFileURL(resolve(source, 'src/eleven/match.ts')).href)
  const rows = [783100, 783101, 783102, 783103].map(seed => verify(reference(seed), match))
  console.log(JSON.stringify(rows, null, 2))
}

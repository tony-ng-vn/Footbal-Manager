import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import type { Belief, Intent, Sight } from '../../../../../src/small-match/model.ts'
import type { SensorMemory } from '../../../../../src/small-match/perception/sight.ts'
import type { playerMemory } from '../../../../../src/small-match/player.ts'
import { fixtures, type Fixture, type Squad } from '../../release-time/fixtures.ts'
import { command } from '../delay/access.ts'
import type { Row } from '../delay/audit.ts'
import { span, trace, type Reading } from '../execution/trace.ts'
import { play } from '../match.ts'
import { stamp, verify } from '../pair.ts'
import type { Case } from '../sightings/examine.ts'
import { schedule, unique, type Cut, type Removal } from './schedule.ts'
import { filter, residue, witness } from './sensor.ts'

type Factory = (...args: [...Parameters<Squad>, ReturnType<typeof playerMemory>]) => ReturnType<Squad>
const archive = (name: string) => new URL('../../../../../../glance/src/' + name + '.ts', import.meta.url).href
const { playerMemory: fresh }: { playerMemory: typeof playerMemory } = await import(archive('small-match/player'))
const { squadBrain: live }: { squadBrain: Factory } = await import(archive('eleven/filtered-decisions'))
const { squadBrain: copy }: { squadBrain: Factory } = await import(archive('eleven/filtered-choice-probe'))

function attach(build: Factory, start: number, cuts: Cut[]) {
  const { runners, dropped } = filter(start, cuts)
  const memory = fresh()
  memory.sensor.runners = runners
  const brain: Squad = (...args) => build(...args, memory)
  return { brain, dropped }
}

type Frame = { proof: ReturnType<typeof stamp>, movement: ReturnType<typeof command> }

type History = { frames: Frame[], views: Belief['others'][] }
export type Clip = { initial: SensorMemory, peripheral: number, samples: { input: Sight, reading: Reading }[] }

function run(config: Fixture, row: Case, cuts: Cut[], original?: History) {
  const { team, tick: start, player } = row
  const active = attach(live, start, cuts), shadow = attach(copy, start, cuts)
  const reader = trace(config, team, row, 'glance', original && shadow.brain)
  const frames: Frame[] = [], views: Belief['others'][] = []
  let lastCommand: Intent | undefined
  const reads = cuts.map(c => ({ ...c, skipped: [] as number[], next: null as number | null }))
  let check: ReturnType<typeof witness> | undefined, split: number | null = null
  const memory: SensorMemory = { runners: new Map() }
  let clip: Clip | undefined, peripheral = 0
  for (const frame of play(config, team, start + span, { replace: player }, original && active.brain)) {
    const { sample, inputs, actual } = frame
    const { tick } = sample.frame
    const index = inputs.findIndex(s => s.self.id === player)
    const { view, plan } = actual[index]
    if (!check) {
      const profile = config.teams[team].roster.find(p => p.number === view.self.number)
      assert(profile && 'peripheral' in profile && typeof profile.peripheral === 'number')
      peripheral = profile.peripheral
      check = witness(start, cuts, peripheral, memory)
    }
    const reading = reader.watch(frame)
    const proof = stamp(sample, inputs, actual)
    const movement = command(plan)
    frames.push({ proof, movement })
    if (original && split === null) {
      verify(original.frames[tick].proof, proof, !!active.dropped.length)
      if (!isDeepStrictEqual(movement, original.frames[tick].movement)) split = tick - start
    }
    if (tick >= start && !reading) continue
    check(inputs[index], view, active.dropped)
    if (!original && tick === start) clip = { initial: structuredClone(memory), peripheral, samples: [] }
    if (clip && reading && tick > start && tick <= start + row.window.ticks)
      clip.samples.push({ input: inputs[index], reading })
    if (reading) {
      views.push(view.others)
      lastCommand = plan
    }
    if (tick <= start) continue
    const offset = tick - start
    for (const r of reads) {
      if (r.next === null && offset > r.through && view.others.some(p => p.id === r.id && !p.age))
        r.next = offset
    }
    if (!original && offset <= row.window.ticks) {
      const expected = row.tracks.filter(t => t.full.includes(offset)).map(t => t.id).sort()
      assert.deepEqual(view.others.filter(p => !p.age).map(p => p.id), expected)
    }
  }
  const { arm, observed } = reader.finish()
  assert.deepEqual(shadow.dropped, active.dropped.filter(d => d.tick <= arm.last))
  for (const { id, tick } of shadow.dropped) reads.find(r => r.id === id)!.skipped.push(tick - start)
  assert(lastCommand && views.length === arm.last - start + 1)
  const late = cuts.some(c => start + c.through > arm.last)
  if (!late) assert.deepEqual(shadow.dropped, active.dropped)
  if (split !== null && split > arm.last - start) split = null
  const remaining = residue(original?.views ?? views, views, team, split)
  return { frames, views, late, clip, result: { arm, observed, reads, split, lastCommand, remaining } }
}

type Attempt = ReturnType<typeof run>['result']

export function remove(config: Fixture, row: Case, cuts: Cut[], original: History) {
  const first = run(config, row, cuts, original)
  if (!first.late) return { history: first, trial: { ...first.result, capped: false } }
  // A closing event arrives with the observation. If it came sooner
  // than on the reference path, remove any filter from that tick onward.
  const end = first.result.arm.last
  const bounded = cuts.map(c => ({ ...c, through: Math.min(c.through, end - row.tick) }))
  const final = run(config, row, bounded, original)
  assert(!final.late && final.result.arm.last === end)
  for (let i = 0; i <= end + 1; i++) verify(first.frames[i].proof, final.frames[i].proof, i > end)
  return { history: final, trial: { ...final.result, capped: true } }
}

export function reference(row: Case, prior: Row) {
  const { seed, press, team, tick, player } = row
  assert.deepEqual([prior.seed, prior.press, prior.team, prior.tick, prior.player], [seed, press, team, tick, player])
  const { fixture } = fixtures(seed).find(f => f.press === press && f.team === team)!
  const { frames, views, result: control, clip } = run(fixture, row, [])
  assert(clip && clip.samples.length === row.window.ticks)
  for (const key of ['arm', 'observed'] as const)
    assert.equal(JSON.stringify(control[key]), JSON.stringify(prior.full[key]), 'Immediate-access reference changed')
  return { fixture, frames, views, control, clip }
}

export function compare(row: Case, prior: Row) {
  const { seed, press, team, tick, player, window, tracks } = row
  const { fixture, frames, views, control } = reference(row, prior)
  const jobs = unique(schedule(tracks, window.ticks))
  const trials: Partial<Record<Removal, Attempt & { capped: boolean }>> = {}
  for (const name of Object.keys(jobs) as Removal[]) {
    const cuts = jobs[name]!
    const { trial } = remove(fixture, row, cuts, { frames, views })
    assert(trial.reads.some(r => r.skipped.length))
    trials[name] = trial
  }
  return { seed, press, team, tick, player, limit: window.ticks, control, trials }
}

export type Comparison = ReturnType<typeof compare>

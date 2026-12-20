import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Team } from '../../../../../src/small-match/model.ts'
import { fixtures, type Fixture, type Squad } from '../../release-time/fixtures.ts'
import { span, trace, type Reading } from '../execution/trace.ts'
import { play } from '../match.ts'
import { chooseKick, glance, target } from '../native.ts'
import { limit } from '../outcome.ts'
import { stamp, verify, type Decision } from '../pair.ts'
import type { opening } from '../replay.ts'
import { changes, optionsFor } from '../visibility.ts'
import { access, command, observations, wait, type Difference } from './access.ts'

type Opening = ReturnType<typeof opening>
type Case = Opening['games'][number]['rows'][number]
type Check = ReturnType<typeof stamp>
type Gate = ReturnType<typeof access>
type Changed = ReturnType<typeof changes>
type Instrument = (...args: [...Parameters<Squad>, Gate['ask']]) => ReturnType<Squad>
export type Views = { roster: { id: string, team: Team }[], full: Reading[], restricted: Reading[] }

async function instrument(name: string) {
  const path = new URL('../../../../../../glance/src/eleven/timed-' + name + '.ts', import.meta.url)
  const { squadBrain }: { squadBrain: Instrument } = await import(path.href)
  return (gate: Gate): Squad => (...args) => squadBrain(...args, gate.ask)
}
const controller = await instrument('decisions')
const observer = await instrument('choice-probe')

// Hold the physical inputs fixed for sight comparisons only. The match
// continues on its own path after the first different movement instruction.
function replay(fixture: Fixture, team: Team, row: Case, history: Check[],
  usual: Map<number, Decision>, delay: number, views?: Reading[]) {
  const { player, tick: start } = row
  const live = access(start, delay), copy = access(start, delay)
  const reader = trace(fixture, team, row, 'glance', observer(copy))
  const policy = delay ? controller(live) : glance
  const eligible = optionsFor(chooseKick, fixture)
  const differences: Difference[] = []
  let quarter: Changed | null = null
  let split: number | null = null
  for (const frame of play(fixture, team, start + span, { replace: player }, policy)) {
    const { sample, inputs, actual } = frame
    const tick = sample.frame.tick
    const seen = reader.watch(frame)
    if (views && seen) views.push({ ...seen, view: structuredClone(seen.view) })
    if (split !== null || tick > start + limit * TICK_HZ) continue
    verify(history[tick], stamp(sample, inputs, actual), tick > start + delay)
    if (tick <= start) continue
    const reference = usual.get(tick)!
    const current = actual.find(d => d.view.self.id === player)!
    const a = reference.view, b = current.view
    if (!a.restart && !b.restart) {
      const delta = changes(a, structuredClone(b), eligible)
      if (tick === start + wait) {
        assert.deepEqual(delta, delay ? changes(a, a, eligible) : row.later!.delta)
        quarter = delta
      }
      const changed = (d: Changed['rivals']) => !!(d.gained.length || d.lost.length)
      differences.push({ tick, turned: a.gaze !== b.gaze, rivals: changed(delta.rivals),
        mates: changed(delta.mates), ball: delta.ball !== 0 })
    }
    if (!isDeepStrictEqual(command(reference.plan), command(current.plan))) split = tick
  }
  assert(split === null || split >= start + delay + 1)
  const { arm, observed } = reader.finish()
  if (delay) assert.deepEqual(live.offers.filter(o => o.tick <= arm.last), copy.offers)
  else assert.equal(JSON.stringify(observed), JSON.stringify(row.glance))
  const initial = usual.get(start)!.view
  assert.equal(copy.offers[0]?.tick, start)
  assert.equal(copy.offers[0]?.bearing, target(initial, fixture))
  const first = arm.choices[0]?.tick
  const look = observations(start, arm.last, first, copy.offers, differences)
  const atQuarter = arm.last >= start + wait && quarter ? { delta: quarter } : null
  return { arm, observed, look, offers: copy.offers, atQuarter,
    split: split !== null && split <= arm.last ? split - start : null }
}

export function compare({ seed, games }: Opening, readings?: Views[]) {
  return fixtures(seed).flatMap(({ press, team, fixture }, index) => {
    const game = games[index]
    assert(game.press === press && game.team === team)
    const history: Check[] = []
    const roster: Views['roster'] = []
    // Check the same instrument with every receiving glance withheld
    // against the original player on copies of that player's inputs.
    const cases = game.rows.map(row => ({
      row, usual: new Map<number, Decision>(),
      masked: trace(fixture, team, row, 'glance', observer(access(0, Infinity))),
    }))
    for (const frame of play(fixture, team, 60 * TICK_HZ, {})) {
      const { sample, inputs, actual } = frame
      history.push(stamp(sample, inputs, actual))
      const tick = sample.frame.tick
      if (readings && tick === 0) for (const { id, team } of sample.frame.players) roster.push({ id, team })
      for (const { row, masked, usual } of cases) {
        masked.watch(frame)
        if (tick >= row.tick && tick <= row.tick + limit * TICK_HZ)
          usual.set(tick, structuredClone(actual.find(d => d.view.self.id === row.player)!))
      }
    }
    assert.equal(history.length, game.frames)
    assert.equal(createHash('sha256').update(JSON.stringify(history)).digest('hex'), game.digest)
    return cases.map(({ row, masked, usual }) => {
      const { player, tick, source } = row
      const parent = { arm: masked.read(row.parent), observed: row.parent }
      const views: Views | undefined = readings && { roster, full: [], restricted: [] }
      const full = replay(fixture, team, row, history, usual, 0, views?.full)
      const restricted = replay(fixture, team, row, history, usual, wait, views?.restricted)
      if (views) readings!.push(views)
      return { seed, press, team, player, tick, source, parent, full, restricted }
    })
  })
}

export type Row = ReturnType<typeof compare>[number]

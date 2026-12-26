import assert from 'node:assert/strict'
import test from 'node:test'
import type { MatchEvent, MatchFrame, Replay, Restart, Runner } from '../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { audit, evaluate, inspect, inspectContacts } from './index.ts'

const spot = (x: number) => ({ x, y: 0 })
const kickoff: Restart = { team: 0, kind: 'kickoff', taker: 'a', spot: spot(0) }

// A log fixture only. Two players alternate strikes, touches and settled control.
// Opponent c stands halfway between the two so a deflection can be inserted.
function fixture(seed = 1): Replay {
  const players: Runner[] = [0, 4, 2, 8, 10, 12].map((x, i) => ({
    id: 'abcdef'[i], team: i === 2 || i > 3 ? 1 : 0, number: i, keeper: false,
    x: x - .4, y: 0, vx: 0, vy: 0, facing: 0,
  }))
  const frames = Array.from({ length: 60 * TICK_HZ + 1 }, (_, tick): MatchFrame => {
    const t = tick / TICK_HZ % 4
    const x = 4 * Math.min(1, t, Math.max(0, 3 - t))
    return { tick, score: [0, 0], ball: { ...spot(x), z: 0 }, players, restart: tick ? undefined : kickoff,
      boots: players.map(p => ({ ...spot(p.x + .4), plant: 0, phase: 0, swing: 0 })),
      intents: players.map((p, i) => t >= 2*i && t < 2*i + .1 && i < 2
        ? { action: 'pass', swing: 5, target: spot(p.x), reason: 'free lane', facing: 0 }
        : { action: 'hold', swing: 0, target: spot(p.x), reason: 'waiting', facing: 0 }) }
  })
  const events: MatchEvent[] = [{ time: 0, kind: 'restart', team: 0, player: 'a', restart: 'kickoff', position: spot(0) }]
  for (let t = 0; t < 60; t += 2) {
    const back = t % 4 !== 0
    const reception = { team: 0 as const, player: back ? 'a' : 'b', position: spot(back ? 0 : 4) }
    events.push({ time: t + .025, kind: 'strike', team: 0, action: 'pass', player: back ? 'b' : 'a',
      position: spot(back ? 3.9 : .1) },
    { time: t + 1, kind: 'touch', ...reception }, { time: t + 1.25, kind: 'control', ...reception })
  }
  return { seed, frames, events }
}

test('one held request is one attempt and a deflected reception is a recovery', () => {
  const replay = fixture()
  replay.events.splice(2, 0, { time: .5, kind: 'touch', team: 1, player: 'c', position: spot(2) })
  const game = audit(replay)
  assert.deepEqual(game.errors, [])
  const [home, away] = game.teams
  assert.equal(home.requests, 30)
  assert.equal(home.executed, 30)
  assert.equal(home.passes, 30)
  assert.equal(home.direct, 29)
  assert.equal(home.openPasses, 29)
  assert.equal(home.openDirect, 29)
  assert.equal(home.recoveries, 1)
  assert.equal(home.turnovers, 0)
  assert.equal(away.touches, 1)
  const [row] = inspect(replay, .025, .025)
  assert.equal(row.tick, 0)
  assert.equal(row.actor, 'a')
  assert.equal(row.request, 5)
  assert.match(row.events, /strike/)
})

test('late, short and interrupted passes stay distinct from direct control', () => {
  const { events, ...rest } = fixture()
  const [restart, kick, touch, control, next] = events
  const team = (...tail: MatchEvent[]) => audit({ ...rest, events: [restart, kick, ...tail] }).teams[0]
  assert.equal(team(touch, { ...control, time: 2.026 }).recoveries, 1)
  assert.equal(team({ ...touch, position: spot(1) }, control).recoveries, 1)
  assert.equal(team(touch, next).unresolved, 2)
  const steal = { ...touch, time: 2.5, team: 1 as const, player: 'c', position: spot(2) }
  const interception = { ...steal, kind: 'control' as const, time: 2.6 }
  const stats = team(touch, control, next, steal, interception, restart, touch, control)
  assert.equal(stats.intercepted, 1)
  assert.equal(stats.turnovers, 1)
})

test('localize a ghost strike, unearned control, broken decisions, clock and score', () => {
  const replay = fixture()
  replay.frames[0].intents[0].swing = 0
  replay.frames[1].boots[2].phase = NaN
  replay.frames[2].tick++
  replay.frames[9].score[0]++
  replay.events[1].position = spot(8)
  replay.events[3].player = 'a'
  replay.frames.pop()
  const { errors } = audit(replay)
  for (const code of ['clock', 'score', 'boot', 'contact-gap', 'ball-gap', 'unrequested-strike', 'control']) {
    assert.ok(errors.some(e => e.code === code), code)
  }
  assert.equal(errors.find(e => e.code === 'contact-gap')?.time, .025)
})

test('a frozen ball and a frozen restart cannot pass as a completed minute', () => {
  const replay = fixture()
  for (const f of replay.frames) f.ball.x = 0
  assert.ok(audit(replay).errors.some(e => e.code === 'stall'))
  for (const f of replay.frames) f.restart = kickoff
  const result = audit(replay)
  assert.equal(result.longestRestart, 60)
  assert.ok(result.errors.some(e => e.code === 'restart-wait'))
})

test('repeating the same seed compares hidden-in-the-score changes and retains failed seeds', () => {
  let calls = 0
  const report = evaluate((seed, seconds) => {
    assert.equal(seconds, 60)
    if (seed === 3) throw Error('fixture failed')
    const replay = fixture(seed)
    if (++calls === 4) replay.frames[1000].intents[1].reason = 'different'
    return replay
  }, [1, 2, 3])
  assert.equal(report.passed, false)
  assert.equal(report.verified, 1)
  assert.equal(report.matches[1].reproducible, false)
  assert.equal(report.failures[0].seed, 3)
  assert.equal(report.distinctBallPaths, 1)
  assert.throws(() => evaluate(fixture, []))
  assert.throws(() => evaluate(fixture, [1, 1]))
})

test('a canceled swing needs both a recent request and a visibly moving boot', () => {
  const replay = fixture()
  const { frames, events } = replay
  frames[39].intents[1] = frames[40].intents[1]
  frames[40].intents[1] = frames[38].intents[1]
  frames[40].boots[1].swing = 3
  events[4].action = 'hold'
  const result = audit(replay)
  assert.deepEqual(result.errors, [])
  assert.equal(result.teams[0].offRequest, 1)
  assert.equal(result.teams[0].windDown, 1)
  frames[40].boots[1].swing = 0
  assert.ok(audit(replay).errors.some(e => e.code === 'unrequested-strike'))
})

test('a goal can relocate the ball, but a goal far from the actual ball cannot justify the reset', () => {
  const replay = fixture()
  const last = replay.frames.at(-1)!
  last.restart = { ...kickoff, taker: 'c', team: 1 }
  last.score[0]++
  for (const f of replay.frames.slice(-40, -1)) f.ball.x = 4 + 12.11 * (f.tick / TICK_HZ - 58) / 1.99
  replay.events.splice(-2, 2,
    { time: 59.99, kind: 'goal', team: 0, player: 'b', position: spot(16.11) },
    { time: 60, kind: 'restart', team: 1, player: 'c', restart: 'kickoff', position: spot(0) })
  assert.deepEqual(audit(replay).errors, [])
  replay.events.at(-2)!.position.x = -16.11
  replay.events.at(-1)!.team = 0
  const codes = audit(replay).errors.map(e => e.code)
  for (const code of ['goal', 'ball-gap', 'restart-team']) assert.ok(codes.includes(code), code)
})

test('a strike exactly at the start of an interval releases the current restart', () => {
  const replay = fixture()
  replay.events[1].time = 0
  replay.events[1].position = spot(0)
  assert.deepEqual(audit(replay).errors, [])
})

test('a flurry of impacts can hide repeated powered strikes inside one decision', () => {
  const replay = fixture()
  const kick = replay.events[1]
  const block: MatchEvent = { ...kick, kind: 'touch', player: 'c', team: 1, speed: 2 }
  replay.frames[0].boots[2].x = .25
  replay.events.splice(2, 0, { ...block, time: .03 }, { ...kick, time: .035, speed: 7 }, { ...block, time: .04 })
  const game = audit(replay)
  assert.deepEqual(game.errors, [])
  assert.equal(game.teams[0].repeatStrikes, 1)
  assert.equal(game.teams[0].executed, 30)
  assert.equal(game.teams[0].strikes, 31)
  assert.equal(game.peakContacts.count, 4)
  assert.ok(game.warnings.some(w => w.code === 'contact-burst'))
  const rows = inspectContacts(replay, .03, .01)
  assert.equal(rows.length, 4)
  assert.equal(rows[2].msSincePrevious, 5)
  assert.equal(rows[2].ballMps, 7)
})

test('surface an earlier outside command even when the runner is already trying to brake', () => {
  const replay = fixture()
  for (const f of replay.frames.slice(0, 121)) {
    const players: Runner[] = f.players
    f.players = players.slice()
    const x = 17.6 - .1 * Math.abs(f.tick - 60)
    f.players[5] = { ...f.players[5], x, vx: f.tick <= 60 ? 2 : -2 }
    f.boots[5].x = x + .4
    if (f.tick <= 45) f.intents[5].target = spot(18)
  }
  const game = audit(replay)
  assert.ok(game.errors.some(e => e.code === 'runner-bounds' && e.player === 'f'))
  assert.equal(game.bounds.runner?.time, 3)
  assert.equal(game.bounds.runner?.outwardMps, 2)
  assert.equal(game.bounds.runner?.lastOutside?.time, 2.25)
  assert.ok(game.bounds.runner!.targetMetres < 0)
  assert.equal(game.bounds.target?.metres, 2)
  const [row] = inspect(replay, 3, 0, 'f')
  assert.equal(row.runnerX, 17.6)
  assert.equal(row.targetX, 11.6)
})

test('a contact on a decision boundary belongs to the recorded interval', () => {
  const replay = fixture()
  const strike = replay.events[1]
  strike.time = 1 / TICK_HZ
  strike.position = spot(.2)
  strike.decisionTick = 0
  replay.frames[1].intents[0] = replay.frames[2].intents[0]
  assert.deepEqual(audit(replay).errors, [])
  strike.decisionTick = 1
  assert(audit(replay).errors.some(e => e.code === 'unrequested-strike'))
  strike.decisionTick = 4
  assert(audit(replay).errors.some(e => e.code === 'clock'))
})

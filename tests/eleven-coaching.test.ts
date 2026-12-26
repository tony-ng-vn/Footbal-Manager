import assert from 'node:assert/strict'
import test from 'node:test'
import { drill, request, rolling, runner } from '../research/contact/drills.ts'
import { regulation } from '../src/eleven/formation.ts'
import { sideline } from '../src/eleven/match.ts'
import { TICK_HZ } from '../src/types.ts'
import { intensity, makeCoach, possession, type Adjustment, type CoachView, type Plan } from '../src/eleven/coaching.ts'

test('a coach distinguishes a live run behind the line from a stranded attacker', () => {
  for (const sign of [1, -1] as const) {
    function threat(x: number, vx: number, cover = false, offside = true, carrier = 12, line = 23, press = false) {
      // Opponents attack towards positive depth in this test.
      const point = (depth: number) => -sign * depth
      const { from } = drill({
        players: [
          runner(point(52), 0, 0, 0, 0, 1), runner(point(line), cover ? 6 : -6, 0, 0, 0, 2),
          runner(point(press ? carrier : 2), press ? -.7 : -15, 0, 0, 0, 4),
          runner(point(carrier), 0, 0, 0, 1, 8), runner(point(x), 6, sign === 1 ? Math.PI : 0, vx, 1, 9),
        ], ball: rolling(point(carrier), 0), seconds: 1, command: p => request(p, p.facing),
      })
      return sideline(from, 0, sign, regulation, offside)
    }
    assert.equal(threat(25, 0).behind, 0)
    assert.equal(threat(25, 0, false, false).behind, 1)
    assert.equal(threat(22, 0).behind, 0)
    assert.equal(threat(22, 4).behind, 1)
    assert.equal(threat(22, 4, true).behind, 0)
    assert(threat(25, 0, false, true, 27).behind > 0)
    assert.equal(threat(51, 0, false, true, 51, 50).behind, 0, 'no depth left to protect')
    assert.equal(threat(22, 4, false, true, 12, 23, true).behind, 0)
  }
})

type Sample = Omit<CoachView, 'tick'>
const crowded: Sample = { possession: 'us', progress: -.4, pressure: 2, behind: 0 }
const exposed: Sample = { possession: 'them', progress: -.4, pressure: 1, behind: 1 }

function watch(coach: ReturnType<typeof makeCoach>, sample: Sample, start = 0, seconds = 12) {
  const changes: Adjustment[] = []
  for (let i = 0; i < seconds; i++) {
    const change = coach.observe({ ...sample, tick: start + i * TICK_HZ })
    if (change) changes.push(change)
  }
  return changes
}

test('both elevens can defend a kickoff and offer different ways to cover and stretch the pitch', () => {
  for (const plan of [possession, intensity]) {
    assert.deepEqual(plan.roles.map(r => r.number).sort((a, b) => a - b), Array.from({ length: 11 }, (_, i) => i + 1))
    assert.deepEqual(plan.roles.filter(r => r.duty === 'keeper').map(r => r.number), [1])
    assert.equal(plan.roles.find(r => r.number === 9)?.attack[1], 0)
    assert(plan.press >= 0 && plan.press <= 1 && plan.direct >= 0 && plan.direct <= 1)
    for (const { home, attack, defend } of plan.roles) {
      assert(home[0] < 0 && Math.hypot(home[0] * 52.5, home[1] * 34) >= 9.15)
      for (const [x, y] of [home, attack, defend]) assert(Math.abs(x) <= 1 && Math.abs(y) <= 1)
    }
  }
  const step = possession.roles.find(r => r.duty === 'invert')!
  const pivot = possession.roles.find(r => r.duty === 'pivot')!
  assert(Math.abs(step.attack[0] - pivot.attack[0]) < Math.abs(step.defend[0] - pivot.defend[0]))
  const eights = possession.roles.filter(r => r.duty === 'eight')
  assert.equal(eights.length, 2)
  assert.equal(possession.roles.filter(r => r.duty === 'back' && r.attack[0] < step.attack[0]).length, 3)
  assert.equal(possession.roles.filter(r => r.duty === 'wing' &&
    eights.every(e => Math.abs(r.attack[1]) > Math.abs(e.attack[1]))).length, 2)
  const nine = intensity.roles.find(r => r.number === 9)!
  assert.equal(nine.duty, 'false-nine')
  const inside = intensity.roles.filter(r => r.duty === 'inside')
  assert.equal(inside.filter(r => r.attack[0] > nine.attack[0]).length, 2)
  assert.equal(intensity.roles.filter(r => r.duty === 'overlap' &&
    inside.every(f => Math.abs(r.attack[1]) > Math.abs(f.attack[1]))).length, 2)
  assert(intensity.press > possession.press && intensity.direct > possession.direct)
})

test('swapping the plan or changing player labels preserves the response to the same evidence', () => {
  const other: Plan = { ...intensity, line: -2, support: 1.5,
    roles: intensity.roles.toReversed().map(r => ({ ...r, name: String(r.number) })) }
  for (const initial of [possession, intensity, other]) {
    const original = structuredClone(initial)
    const first = makeCoach(initial), second = makeCoach(initial)
    const live = first.plan
    const [exit] = watch(first, crowded)
    assert.equal(exit.key, 'support')
    assert.equal(exit.before, initial.support)
    assert(exit.after > exit.before)
    assert.match(exit.evidence, /5 m/)
    assert.deepEqual(live, { ...original, support: exit.after })
    assert.deepEqual(second.plan, original)
    const [cover] = watch(second, exposed)
    assert.equal(cover.key, 'line')
    assert.equal(cover.before, initial.line)
    assert(cover.after < cover.before)
    assert.match(cover.evidence, /behind|beyond/)
    assert.deepEqual(second.plan, { ...original, line: cover.after })
    first.plan.roles[0].attack[0] = 0
    assert.deepEqual(initial, original)
    assert.deepEqual(second.plan.roles, original.roles)
  }
})

test('both changes wait out one coach cooldown and reverse exactly, even across halftime', () => {
  const half = 45 * 60 * TICK_HZ
  for (const [risk, clear] of [[crowded, { ...crowded, pressure: 1 }], [exposed, { ...exposed, behind: 0 }]]) {
    const start = half - 12 * TICK_HZ
    const coach = makeCoach(intensity)
    const events = watch(coach, risk, start)
    assert.equal(events.length, 1)
    const [change] = events
    assert(change.tick < half && change.cooldownUntil > half)
    assert(Number.isSafeInteger(change.cooldownUntil))
    for (let tick = half; tick < change.cooldownUntil; tick += TICK_HZ) {
      assert.equal(coach.observe({ ...clear, tick }), undefined)
    }
    const undo = coach.observe({ ...clear, tick: change.cooldownUntil })!
    assert.equal(undo.tick, change.cooldownUntil)
    assert.equal(undo.key, change.key)
    assert.equal(undo.before, change.after)
    assert.equal(undo.after, change.before)
    assert.notEqual(undo.evidence, change.evidence)
    assert.deepEqual(coach.plan, intensity)
  }
})

test('a change requires recent, repeated evidence in the right phase, never just elapsed time', () => {
  for (const sample of [{ ...crowded, pressure: 1 }, { ...crowded, progress: .4 },
    { ...exposed, behind: 0 }, { ...exposed, possession: 'loose' } as const]) {
    assert.deepEqual(watch(makeCoach(possession), sample), [])
  }
  const coach = makeCoach(possession)
  for (let tick = 0; tick < TICK_HZ; tick++) assert.equal(coach.observe({ ...crowded, tick }), undefined)
  for (let i = 1; i <= 8; i++) {
    assert.equal(coach.observe({ ...crowded, tick: i * 60 * TICK_HZ }), undefined)
  }
  const start = 9 * 60 * TICK_HZ
  const changes = watch(coach, crowded, start, 180)
  assert.equal(changes.length, 1)
  assert(changes[0].tick > start)
  assert.deepEqual(watch(coach, { ...crowded, possession: 'loose' }, start + 180 * TICK_HZ, 120), [])
  assert.equal(coach.plan.support, changes[0].after)
})

test('split evidence holds the plan and both instructions share a cooldown', () => {
  const coach = makeCoach(possession)
  for (const [i, pressure] of [1, 2, 1, 2, 1, 2].entries()) {
    assert.equal(coach.observe({ ...crowded, pressure, tick: i * TICK_HZ }), undefined)
  }
  const exit = coach.observe({ ...crowded, tick: 6 * TICK_HZ })!
  assert.equal(exit.key, 'support')
  assert.match(exit.evidence, /4 of 6/)
  for (let tick = exit.tick + TICK_HZ; tick < exit.cooldownUntil; tick += TICK_HZ) {
    assert.equal(coach.observe({ ...exposed, tick }), undefined)
  }
  // A reassuring current sighting must not deliver a stale warning.
  assert.equal(coach.observe({ ...exposed, behind: 0, tick: exit.cooldownUntil }), undefined)
  const cover = coach.observe({ ...exposed, tick: exit.cooldownUntil + TICK_HZ })!
  assert.equal(cover.key, 'line')
  assert.deepEqual(coach.plan, { ...possession, support: exit.after, line: cover.after })
})

test('opposing ties stay loose in either roster order until a player is closer', () => {
  for (const sign of [1, -1] as const) {
    const x = -sign * 15
    const home = runner(x, -.5), away = runner(x, .5, Math.PI, 0, 1)
    const press = runner(x, 3, 0, 0, 1, 7)
    const see = (...players: typeof home[]) => sideline({ tick: 0, players: [...players, press], ball: rolling(x, 0) },
      0, sign, regulation, true)
    for (const pair of [[home, away], [away, home]]) {
      const tied = see(...pair)
      assert.equal(tied.possession, 'loose')
      assert.deepEqual(watch(makeCoach(intensity), tied), [])
      const closer = see(...pair, runner(x, .499, 0, 0, 0, 7))
      assert.equal(closer.possession, 'us')
      assert.equal(watch(makeCoach(intensity), closer)[0].tick, 3 * TICK_HZ)
    }
    assert.equal(see(home, runner(x, .5, 0, 0, 0, 7)).possession, 'us')
    assert.equal(see(runner(x, 2)).possession, 'loose')
  }
})

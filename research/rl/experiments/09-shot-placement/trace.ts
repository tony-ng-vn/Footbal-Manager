// Why does the hand-written forward shoot so close to the keeper? One row per
// chance: what each candidate aim scored when the shot was chosen, where the
// keeper was believed to be and where he was, where the ball went, and how the
// chance ended. Nothing here is a score. Research only. From the repository root:
//   node --no-warnings research/rl/experiments/09-shot-placement/trace.ts --count 2000 --out <rows.jsonl>
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { OFFSET } from '../../../../src/possession.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { atan2, cos, sin } from '../../../../src/small-match/angles.ts'
import { RADIUS } from '../../../../src/physics/types.ts'
import { bootHeight } from '../../../../src/small-match/ankle.ts'
import { bodyRadius, contactDistance, running, windup, type Belief, type MatchEvent, type MatchFrame, type Point, type Runner } from '../../../../src/small-match/model.ts'
import { arrival, danger, meetingPoint } from '../../../../src/small-match/perception/reach.ts'
import { projectRun, roll } from '../../../../src/small-match/perception/sight.ts'
import type { BrainOptions, Tune } from '../../../../src/eleven/decisions.ts'
import { regulation } from '../../../../src/eleven/formation.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { episode, type Arm } from '../07-finishing-vs-keeper/drill.ts'

const goalX = regulation.length / 2, post = regulation.goalWidth / 2
const FORWARD = 'home-9', KEEPER = 'away-1'
const angle = (a: Point, b: Point) => atan2(b.y - a.y, b.x - a.x)
const wrap = (a: number) => atan2(sin(a), cos(a))
const shift = (a: Point, direction: number, metres: number) => ({ x: a.x + metres * cos(direction), y: a.y + metres * sin(direction) })
const round = (x: number) => +x.toFixed(3)

type Kick = Parameters<NonNullable<BrainOptions['value']>>[1]
export type Option = { action: Kick['action'], aim: Point, swing: number, base: number, benefit: number, delay: number, risk: number, utility: number }
export type Choice = { tick: number, belief: Belief, options: Option[] }

// The same sums `consider` makes in src/small-match/player.ts for the full
// match (timed routes, open play). `check` below confirms the replica picks
// the kick the player picked.
function releaseTime(self: Runner, ball: Point, kick: Kick) {
  const facing = angle(ball, kick.aim)
  const plant = shift(ball, facing, -OFFSET - contactDistance)
  return Math.max(arrival(self, plant, 0), Math.abs(wrap(self.facing - facing)) / running.turn + windup(kick.swing))
}
export function price(belief: Belief, kick: Kick, benefit: number, base: number): Option {
  const { self, others } = belief, ball = belief.ball!
  const rivals = others.filter(p => p.team !== self.team)
  const delay = releaseTime(self, ball, kick)
  const start = roll(ball, delay)
  const defenders = rivals.map(p => projectRun(p, delay, p.age))
  const carry = kick.action === 'carry'
  const end = carry ? meetingPoint(start, kick.aim, kick.swing, self) : kick.aim
  const risk = danger(defenders, start, end, kick.action === 'shoot' ? 12 : carry ? 3 : 7, carry ? kick.swing : undefined)
  return { action: kick.action, aim: { ...kick.aim }, swing: kick.swing, base, benefit, delay, risk, utility: benefit - 2 * delay - 5 * risk }
}

// Record every choice the forward's hand-written brain makes, without changing it.
export function watch(choices: Choice[]): Tune {
  return (support, options) => ({ support, options: { ...options,
    value(belief, option, facts) {
      const benefit = options.value!(belief, option, facts)
      let now = choices.at(-1)
      if (now?.tick !== belief.tick) choices.push(now = { tick: belief.tick, belief: structuredClone(belief), options: [] })
      now.options.push(price(belief, option, benefit, facts.base))
      return benefit
    } } })
}

// The engine lets a ball meet boots only, below boot height. A player's body does not block it,
// so a ball can cross the disc a keeper's body stands on. `disc` is that disc plus the ball.
// `passed` is how close the free ball came to the keeper's centre from the forward's contact at
// `from` seconds until the goal, the next touch by anyone else, or the end, and its height there.
export const disc = bodyRadius + RADIUS
function keeperOf(frame: MatchFrame): Runner {
  const players: readonly Runner[] = frame.players
  // The drill starts with [forward, keeper]. Still accept reordered recordings.
  return players[1]?.id === KEEPER ? players[1] : players.find(p => p.id === KEEPER)!
}

export function passed(frames: readonly MatchFrame[], events: readonly MatchEvent[], from: number) {
  const first = frames[0].tick
  const stop = events.find(e => e.time > from + 1e-9 && (e.kind === 'goal' || e.kind === 'out' || (e.player !== FORWARD && (e.kind === 'touch' || e.kind === 'strike'))))
  const start = Math.max(0, Math.ceil(from * TICK_HZ - 1e-9) - first)
  const end = Math.min(frames.length - 1, stop ? Math.ceil(stop.time * TICK_HZ - 1e-9) - first : frames.length - 1)
  let gap = Infinity, z = 0
  for (let i = start; i < end; i++) {
    const a = frames[i], b = frames[i + 1]
    const ka = keeperOf(a), kb = keeperOf(b)
    for (let k = 0; k <= 20; k++) {
      const u = k / 20
      const d = Math.hypot(a.ball.x + u * (b.ball.x - a.ball.x) - ka.x - u * (kb.x - ka.x), a.ball.y + u * (b.ball.y - a.ball.y) - ka.y - u * (kb.y - ka.y))
      if (d < gap) { gap = d; z = a.ball.z + u * (b.ball.z - a.ball.z) }
    }
  }
  return { gap, z, lofted: z > bootHeight }
}

export function look(seed: number, arm: Arm, limit: boolean, condition: string, brain?: Partial<BrainOptions>) {
  const choices: Choice[] = []
  const r = episode(seed, arm, { limit, condition, frames: true, tune: watch(choices), brain })
  const { frames, events } = r.replay!
  const first = frames[0].tick
  const row: Record<string, unknown> = { seed, direct: r.direct, goal: r.goal, end: r.end, seconds: round(r.seconds), decisions: r.decisions, keeperTouch: r.keeperTouch,
    defenderTouch: r.defenderTouch, defender: frames[0].players.length > 2, choices: choices.length,
    shootChoices: choices.filter(c => c.options.reduce((a, b) => b.utility > a.utility ? b : a).action === 'shoot').length }
  const struck = r.bootSpeed >= 6 ? events.findLast(e => e.player === FORWARD && e.kind === 'strike' && e.speed === r.shotSpeed) : undefined
  if (!struck) return row
  const i = Math.min(frames.length - 1, Math.floor(struck.time * TICK_HZ + 1e-9) - first)
  const intent = frames[i].intents[0], me = frames[i].players[0]
  const keeperAt = (k: number) => keeperOf(frames[Math.max(0, Math.min(frames.length - 1, k))])
  const keeper = keeperAt(i), b = struck.position
  const shot: Record<string, unknown> = { time: round(struck.time), range: round(r.shotRange), speed: round(r.shotSpeed), run: round(r.run),
    action: intent.action, x: round(b.x), y: round(b.y), keeperAway: round(Math.hypot(keeper.x - b.x, keeper.y - b.y)), keeperOut: round(goalX - keeper.x),
    keeperSpeed: round(Math.hypot(keeper.vx, keeper.vy)), facingError: intent.aim ? round(wrap(me.facing - angle(b, intent.aim))) : null }
  row.shot = shot
  const near = passed(frames, events, struck.time)
  if (Number.isFinite(near.gap)) shot.passed = { gap: round(near.gap), z: round(near.z) }
  // The line the ball starts on, from the two frames after the strike, unless someone else touched it by then.
  const a = frames[i + 1]?.ball, c = frames[i + 2]?.ball
  const touched = events.some(e => e.player !== FORWARD && (e.kind === 'touch' || e.kind === 'strike') && e.time > struck.time && e.time <= (first + i + 2) / TICK_HZ + 1e-9)
  const gapTo = (p: Point, from: Point, dx: number, dy: number) => (p.x - from.x) * dx + (p.y - from.y) * dy > 0
    ? Math.abs((p.x - from.x) * dy - (p.y - from.y) * dx) / Math.hypot(dx, dy) : Math.hypot(p.x - from.x, p.y - from.y)
  if (a && c && !touched && c.x - a.x > .05) {
    const dx = c.x - a.x, dy = c.y - a.y
    shot.gap = round(gapTo(keeper, a, dx, dy))
    shot.cross = round(a.y + (goalX - a.x) * dy / dx)
    shot.launch = round(Math.hypot(dx, dy) * TICK_HZ)
    shot.direction = round(atan2(dy, dx))
    // The keeper and the ball one observation after the strike, for a reach estimate.
    const k = keeperAt(i + 1)
    shot.from = { x: round(a.x), y: round(a.y), t: round((first + i + 1) / TICK_HZ - struck.time) }
    shot.keeper = { x: round(k.x), y: round(k.y), vx: round(k.vx), vy: round(k.vy), facing: round(k.facing) }
  }
  shot.me = { x: round(me.x), y: round(me.y), vx: round(me.vx), vy: round(me.vy), facing: round(me.facing) }
  shot.keeperBefore = { x: round(keeper.x), y: round(keeper.y), vx: round(keeper.vx), vy: round(keeper.vy), facing: round(keeper.facing) }
  if (intent.aim && intent.aim.x === goalX) {
    shot.aim = round(intent.aim.y)
    shot.aimGap = round(gapTo(keeper, b, intent.aim.x - b.x, intent.aim.y - b.y)) // keeper to the intended line, at the strike
    if (shot.direction !== undefined) shot.aimError = round(wrap(shot.direction as number - angle(b, intent.aim)))
  }
  // The choice behind this shot: the tick it was made, how it was priced, and what the keeper did meanwhile.
  const choice = choices.findLast(k => k.tick <= first + i && k.tick === (intent.chosenAt ?? k.tick))
  if (choice && intent.aim) {
    const best = choice.options.reduce((x, y) => y.utility > x.utility ? y : x)
    const shoots = choice.options.filter(o => o.action === 'shoot').sort((x, y) => x.aim.y - y.aim.y)
    const believed = choice.belief.others.find(p => p.id === KEEPER)
    const then = keeperAt(choice.tick - first), ball = choice.belief.ball!
    const picked = shoots.find(o => o.aim.y === intent.aim!.y && intent.aim!.x === goalX)
    const safest = shoots.length ? shoots.reduce((x, y) => y.risk < x.risk ? y : x) : undefined
    shot.choice = {
      tick: choice.tick, wait: round((first + i - choice.tick) / TICK_HZ), matches: best.aim.x === intent.aim.x && best.aim.y === intent.aim.y,
      range: round(Math.hypot(goalX - ball.x, ball.y)), self: { x: round(choice.belief.self.x), y: round(choice.belief.self.y), facing: round(choice.belief.self.facing) },
      ball: { x: round(ball.x), y: round(ball.y), vx: round(ball.vx), vy: round(ball.vy) },
      keeperSeen: !!believed, keeperAge: believed ? round(believed.age) : null,
      keeperBelieved: believed ? { x: round(believed.x), y: round(believed.y), vx: round(believed.vx), vy: round(believed.vy) } : null,
      keeperThen: { x: round(then.x), y: round(then.y), vx: round(then.vx), vy: round(then.vy) },
      keeperMoved: round(Math.hypot(keeper.x - then.x, keeper.y - then.y)),
      // The keeper's distance from the chosen line when it was chosen (true position), to compare with aimGap at the strike.
      gapThen: round(gapTo(then, ball, intent.aim.x - ball.x, intent.aim.y - ball.y)),
      shoots: shoots.map(o => ({ y: round(o.aim.y), benefit: round(o.benefit), delay: round(o.delay), risk: round(o.risk), utility: round(o.utility) })),
      picked: picked ? round(picked.aim.y) : null, pickedRisk: picked ? round(picked.risk) : null,
      safest: safest ? round(safest.aim.y) : null, safestRisk: safest ? round(safest.risk) : null,
      bestCarry: round(Math.max(...choice.options.filter(o => o.action === 'carry').map(o => o.utility))),
    }
  }
  // What stopped it: the first touch by anyone else after the strike.
  const next = events.find(e => e.time > struck.time && e.player !== FORWARD && (e.kind === 'touch' || e.kind === 'strike'))
  if (next) shot.stopped = { by: next.player === KEEPER ? 'keeper' : 'defender', after: round(next.time - struck.time),
    travelled: round(Math.hypot(next.position.x - b.x, next.position.y - b.y)) }
  const scored = events.find(e => e.kind === 'goal' && e.time > struck.time)
  if (scored) shot.flight = round(scored.time - struck.time)
  return row
}

// The numbers the report quotes, from one arm's rows.
type Row = ReturnType<typeof look> & { shot?: any }
export function summary(rows: Row[]) {
  const pct = (xs: number[], q: number) => xs.length ? round([...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))]) : null
  const median = (xs: number[]) => pct(xs, .5), share = (xs: boolean[]) => xs.length ? round(xs.filter(Boolean).length / xs.length) : null
  const shots = rows.filter(r => r.shot).map(r => ({ ...r.shot, direct: r.direct as number }))
  const aimed = shots.filter(s => s.choice && s.aim !== undefined), pathed = aimed.filter(s => s.aimError !== undefined)
  const choices = aimed.map(s => s.choice)
  const lineGap = (k: Point, b: Point, y: number) => {
    const dx = goalX - b.x, dy = y - b.y
    return (k.x - b.x) * dx + (k.y - b.y) * dy > 0 ? Math.abs((k.x - b.x) * dy - (k.y - b.y) * dx) / Math.hypot(dx, dy) : Math.hypot(k.x - b.x, k.y - b.y)
  }
  const notSafest = choices.filter(c => c.picked !== null && c.picked !== c.safest)
  // Error towards the nearer post, for aims off the centre of the goal: the side a margin has to cover.
  const outward = pathed.filter(s => s.aim !== 0).map(s => {
    const aim = angle({ x: s.x, y: s.y }, { x: goalX, y: s.aim }), centre = angle({ x: s.x, y: s.y }, { x: goalX, y: 0 })
    return -s.aimError * Math.sign(wrap(centre - aim))
  })
  const offCentre = pathed.filter(s => s.aim !== 0).map(s => Math.abs(wrap(angle({ x: s.x, y: s.y }, { x: goalX, y: s.aim }) - angle({ x: s.x, y: s.y }, { x: goalX, y: 0 }))))
  const fe = pathed.map(s => s.facingError as number), ae = pathed.map(s => s.aimError as number)
  const mf = fe.reduce((a, b) => a + b, 0) / (fe.length || 1), ma = ae.reduce((a, b) => a + b, 0) / (ae.length || 1)
  const sff = fe.reduce((n, f) => n + (f - mf) ** 2, 0), saa = ae.reduce((n, e) => n + (e - ma) ** 2, 0)
  const sfa = fe.reduce((n, f, i) => n + (f - mf) * (ae[i] - ma), 0)
  const slope = sfa / (sff || 1), correlation = sfa / (Math.sqrt(sff * saa) || 1)
  const onTarget = pathed.filter(s => Math.abs(s.cross) < post - .11)
  const bins = [[0, .5], [.5, 1], [1, 1.5], [1.5, 2.5], [2.5, Infinity]]
  return {
    chances: rows.length, directGoals: rows.filter(r => r.direct).length, goals: rows.filter(r => r.goal).length, shots: shots.length,
    shotsWithGoalAim: aimed.length, replicaPicksTheSameKick: share(choices.map(c => c.matches)),
    a_keeperSeen: { inBelief: share(choices.map(c => c.keeperSeen)), olderThan200ms: share(choices.map(c => (c.keeperAge ?? 9) > .2)),
      positionError: median(choices.filter(c => c.keeperBelieved).map(c => Math.hypot(c.keeperBelieved.x - c.keeperThen.x, c.keeperBelieved.y - c.keeperThen.y))),
      riskOfPickedAim: median(choices.filter(c => c.pickedRisk !== null).map(c => c.pickedRisk)),
      riskSpreadAcrossAims: median(choices.filter(c => c.shoots.length).map(c => Math.max(...c.shoots.map((o: any) => o.risk)) - Math.min(...c.shoots.map((o: any) => o.risk)))) },
    b_choice: { pickedIsLowestRisk: share(choices.filter(c => c.picked !== null).map(c => c.picked === c.safest)),
      riskGivenUpWhenNot: median(notSafest.map(c => c.pickedRisk - c.safestRisk)),
      keeperFromPickedLine: median(choices.filter(c => c.picked !== null).map(c => lineGap(c.keeperThen, c.ball, c.picked))),
      keeperFromWidestCandidate: median(choices.filter(c => c.shoots.length).map(c => Math.max(...c.shoots.map((o: any) => lineGap(c.keeperThen, c.ball, o.y))))) },
    c_execution: { shotsWithPath: pathed.length, aimErrorRad: { median: median(ae.map(Math.abs)), p90: pct(ae.map(Math.abs), .9) },
      aimErrorAtGoalLine: median(pathed.map(s => Math.abs(s.cross - s.aim))), aimFromCentre: median(pathed.map(s => Math.abs(s.aim))),
      crossFromCentre: median(pathed.map(s => Math.abs(s.cross))), onTarget: share(pathed.map(s => Math.abs(s.cross) < post - .11)),
      aimOffCentreRad: median(offCentre), facingOffAimAtStrike: median(fe.map(Math.abs)),
      aimErrorPerRadOfFacing: round(slope), correlationWithFacing: round(correlation),
      errorTowardsPost: { median: median(outward), p95: pct(outward, .95), p975: pct(outward, .975), shareInsideAim: share(outward.map(e => e < 0)) } },
    d_commitment: { waitSeconds: median(choices.map(c => c.wait)), keeperMoved: median(choices.map(c => c.keeperMoved)),
      keeperFromChosenLineAtChoice: median(choices.map(c => c.gapThen)), atStrike: median(aimed.map(s => s.aimGap)) },
    e_timing: { shotTime: median(shots.map(s => s.time)), range: median(shots.map(s => s.range)), ballSpeed: median(shots.map(s => s.speed)), run: median(shots.map(s => s.run)),
      keeperAway: median(shots.map(s => s.keeperAway)), keeperOffHisLine: median(shots.map(s => s.keeperOut)), keeperSpeed: median(shots.map(s => s.keeperSpeed)) },
    // Direct goals from a shot, by how the untouched ball passed the keeper. Only `clear` would beat a keeper with a body.
    pastTheKeeper: (goals => ({ disc: round(disc), directGoalsFromAShot: goals.length, insideHisBodyDisc: goals.filter(s => s.passed.gap < disc).length,
      aboveBootHeight: goals.filter(s => s.passed.z > bootHeight).length, clear: goals.filter(s => s.passed.gap >= disc && s.passed.z <= bootHeight).length,
      closest: { p10: pct(goals.map(s => s.passed.gap), .1), median: median(goals.map(s => s.passed.gap)), p90: pct(goals.map(s => s.passed.gap), .9) } }))(shots.filter(s => s.direct && s.passed)),
    keeperFromPath: { aimedLineAtStrike: median(pathed.map(s => s.aimGap)), actualPath: median(pathed.map(s => s.gap)) },
    onTargetByKeeperFromPath: bins.map(([from, to]) => {
      const inside = onTarget.filter(s => s.gap >= from && s.gap < to)
      return { from, to: Number.isFinite(to) ? to : null, shots: inside.length, directGoals: inside.filter(s => s.direct).length }
    }),
  }
}

if (import.meta.main) {
  const { values: v } = parseArgs({ options: {
    count: { type: 'string', default: '3000' }, offset: { type: 'string', default: '40010000' }, split: { type: 'string', default: 'train' },
    condition: { type: 'string', default: 'familiar' }, limit: { type: 'string', default: '1' }, weights: { type: 'string' },
    brain: { type: 'string' }, rows: { type: 'string' }, out: { type: 'string' }, label: { type: 'string', default: 'trace' } } })
  const arm: Arm = v.weights ? { kind: 'learned', policy: { net: JSON.parse(readFileSync(v.weights, 'utf8')).net } } : { kind: 'ordinary' }
  const list = seeds('07-finishing-vs-keeper', v.split as Split, Number(v.count), Number(v.offset))
  const started = process.cpuUsage()
  const rows = list.map(seed => look(seed, arm, v.limit !== '0', v.condition!, v.brain ? JSON.parse(v.brain) : undefined))
  const used = process.cpuUsage(started)
  if (v.rows) writeFileSync(v.rows, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
  const out = { label: v.label, note: 'Development chances. Nothing here is a score.', seeds: [list[0], list.at(-1)], condition: v.condition,
    legLimit: v.limit !== '0', weights: v.weights ?? null, brain: v.brain ? JSON.parse(v.brain) : null, ...summary(rows as Row[]),
    usage: { label: v.label, chances: rows.length, simulatedSeconds: round(rows.reduce((n, r) => n + (r.seconds as number), 0)),
      decisions: rows.reduce((n, r) => n + (r.decisions as number), 0), workerCpuSeconds: round((used.user + used.system) / 1e6) } }
  if (v.out) {
    writeFileSync(v.out, JSON.stringify(out, null, 1) + '\n')
    appendFileSync(new URL('logs/usage.jsonl', import.meta.url), JSON.stringify(out.usage) + '\n')
  }
  console.log(JSON.stringify(out))
}

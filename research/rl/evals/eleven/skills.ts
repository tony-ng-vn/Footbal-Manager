// Skill measures for a full 11v11 match, collected as the match streams so no
// frame is stored. Research only. Nothing here changes what a player sees or
// does: the collector reads finished frames and events, and the probe wraps
// the `value` hook, passes every call through and counts what the chooser knew.
//
// Definitions (per team, from its own attacking direction in each half):
// - shot distance: metres from the strike to the centre of the goal attacked.
// - on target: the line the ball leaves on (two frames after the strike, no
//   other contact in between) crosses the attacked goal line between the posts.
//   The same rule as experiment 09's matches.ts, plus the check that the goal
//   is the one attacked.
// - aim error: |direction the ball leaves - direction to the striker's aim|,
//   radians, for shots and open-play passes (09's definition).
// - saved: a shot whose next contact by anyone but the shooter is the
//   opposing keeper's, with no goal first.
// - direct reception, completed pass, turnover, recovery: the shared
//   possession tracker's definitions (research/small-match/evaluation/events.ts),
//   restated here so each one also carries a time, a length or a place.
// - press regain: the team wins settled control back within 5 s of losing it,
//   with no restart in between (experiment 04's measure, in whole matches).
// - kick choice: the first `value` call of a player at a tick in open play.
//   Teammates seen = remembered teammates observed within the last 0.6 s, the
//   age the passer uses to keep an option (experiment 10's measure).
import { RADIUS } from '../../../../src/physics/types.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import type { MatchEvent, MatchFrame, Pitch, Team } from '../../../../src/small-match/model.ts'
import type { BrainOptions } from '../../../../src/eleven/decisions.ts'

const epsilon = 1e-8
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const dist = (a: { x: number, y: number }, b: { x: number, y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const r1 = (x: number) => Math.round(x * 10) / 10
const r3 = (x: number) => Math.round(x * 1000) / 1000

export type TeamSkills = {
  shots: number, onTarget: number, shotDistance: number[], shotAimError: number[]
  saved: number // this team's shots stopped by the opposing keeper
  saves: number // the opponent's shots stopped by this team's keeper
  passes: number, passAimError: number[]
  direct: number, directLength: number[], completed: number, completedLength: number[]
  turnovers: number, recoveries: number, recoveryX: number[] // metres from own goal line, own attacking frame
  regains5: number, regain5X: number[]
  kickChoices: number, matesSeen: number, matesRemembered: number, passOptions: number
}
// Moments for picking clips: times in match seconds.
export type TeamMoments = {
  shots: [number, number, number, number][] // time, distance, on target 0/1, goal 0/1
  direct: [number, number][] // time, length
  recoveries: [number, number, number][] // time, metres from own goal, press regain within 5 s 0/1
  goals: number[]
}

const team = (): TeamSkills => ({
  shots: 0, onTarget: 0, shotDistance: [], shotAimError: [], saved: 0, saves: 0, passes: 0, passAimError: [],
  direct: 0, directLength: [], completed: 0, completedLength: [], turnovers: 0, recoveries: 0, recoveryX: [],
  regains5: 0, regain5X: [], kickChoices: 0, matesSeen: 0, matesRemembered: 0, passOptions: 0,
})
const moments = (): TeamMoments => ({ shots: [], direct: [], recoveries: [], goals: [] })

type Shot = [number, number, number, number]
type Pending = { e: MatchEvent, tick: number, until: number, spoiled: boolean, sign: number, mark?: Shot }

export function skillCollector(pitch: Pitch) {
  const skills: [TeamSkills, TeamSkills] = [team(), team()]
  const marks: [TeamMoments, TeamMoments] = [moments(), moments()]
  const ring = new Map<number, MatchFrame>()
  const keeper = new Map<string, boolean>()
  let pending: Pending[] = []
  let sign0: 1 | -1 = 1
  // Possession tracker state, as in events.ts `possessions`.
  let settled: Team | undefined, pass: MatchEvent | undefined, first: MatchEvent | undefined
  let diverted = false
  const lost: [number | undefined, number | undefined] = [undefined, undefined]
  // The last shot still waiting for its next contact.
  let shot: { e: MatchEvent, mark: Shot } | undefined
  const sign = (t: Team) => (t === 0 ? sign0 : -sign0)
  const fromOwnGoal = (t: Team, x: number) => sign(t) * x + pitch.length / 2

  function resolve(p: Pending) {
    const at = ring.get(p.tick), a = ring.get(p.tick + 1)?.ball, c = ring.get(p.tick + 2)?.ball
    const e = p.e, mine = skills[e.team]
    if (!at || !a || !c || p.spoiled || dist(a, c) < .05) return
    const direction = Math.atan2(c.y - a.y, c.x - a.x)
    const index = at.players.findIndex(q => q.id === e.player)
    const aim = at.intents[index]?.aim
    const error = aim ? Math.abs(wrap(direction - Math.atan2(aim.y - e.position.y, aim.x - e.position.x))) : undefined
    if (e.action === 'shoot') {
      if (error !== undefined) mine.shotAimError.push(r3(error))
      const along = Math.cos(direction)
      if (Math.abs(along) > 1e-6 && Math.sign(along) === p.sign) {
        const goalX = p.sign * pitch.length / 2
        const y = a.y + (goalX - a.x) * Math.tan(direction)
        if (Math.abs(y) < pitch.goalWidth / 2 - RADIUS) {
          mine.onTarget++
          if (p.mark) p.mark[2] = 1
        }
      }
    } else if (error !== undefined && !e.restart) mine.passAimError.push(r3(error))
  }

  return {
    frame(f: MatchFrame, direction: 1 | -1) {
      sign0 = direction
      if (!keeper.size) for (const p of f.players) keeper.set(p.id, p.keeper)
      ring.set(f.tick, f)
      ring.delete(f.tick - 6)
    },
    events(list: readonly MatchEvent[]) {
      for (const e of list) {
        const mine = skills[e.team]
        // Any contact spoils the departure line of a strike still in flight.
        if (e.kind === 'touch' || e.kind === 'strike')
          for (const p of pending) if (p.e !== e && e.time > p.e.time - 1e-9 && e.time <= p.until) p.spoiled = true
        // Shot outcome: the first contact by anyone but the shooter, or a goal.
        if (shot && (e.kind === 'touch' || e.kind === 'control' || e.kind === 'strike') && e.player !== shot.e.player) {
          if (e.team !== shot.e.team && keeper.get(e.player!)) { skills[shot.e.team].saved++; mine.saves++ }
          shot = undefined
        }
        if (e.kind === 'goal') {
          marks[e.team].goals.push(r1(e.time))
          if (shot && shot.e.team === e.team) shot.mark[3] = 1
          shot = undefined
        } else if (e.kind === 'out' || e.kind === 'restart' || e.kind === 'offside') shot = undefined

        // Possession tracker, extended with times, lengths and places.
        if (e.kind === 'touch') {
          first ??= e
          if (first.player !== e.player) diverted = true
        } else {
          if (e.kind === 'control') {
            if (settled !== undefined && settled !== e.team) {
              const loser = settled
              skills[loser].turnovers++
              mine.recoveries++
              const x = fromOwnGoal(e.team, e.position.x)
              mine.recoveryX.push(r1(x))
              const regain = lost[e.team] !== undefined && e.time - lost[e.team]! <= 5 + epsilon
              if (regain) { mine.regains5++; mine.regain5X.push(r1(x)) }
              marks[e.team].recoveries.push([r1(e.time), r1(x), regain ? 1 : 0])
              lost[e.team] = undefined
              lost[loser] = e.time
            }
            settled = e.team
            if (pass && pass.team === e.team && pass.player !== e.player) {
              const t = skills[pass.team], length = r1(dist(pass.position, e.position))
              t.completed++
              t.completedLength.push(length)
              if (first && first.player === e.player && !diverted && e.time - pass.time <= 2 + epsilon &&
                dist(pass.position, first.position) >= 2) {
                t.direct++
                t.directLength.push(length)
                marks[pass.team].direct.push([r1(pass.time), length])
              }
            }
          } else if (e.kind !== 'strike') settled = undefined
          if (e.kind === 'restart') lost[0] = lost[1] = undefined
          pass = e.kind === 'strike' && e.action === 'pass' ? e : undefined
          if (pass) mine.passes++
          first = undefined
          diverted = false
        }

        if (e.kind === 'strike' && (e.action === 'shoot' || e.action === 'pass')) {
          const tick = Math.floor(e.time * TICK_HZ + 1e-9)
          let mark: Shot | undefined
          if (e.action === 'shoot') {
            mine.shots++
            const d = dist(e.position, { x: sign(e.team) * pitch.length / 2, y: 0 })
            mine.shotDistance.push(r1(d))
            mark = [r1(e.time), r1(d), 0, 0]
            marks[e.team].shots.push(mark)
            shot = { e, mark }
          }
          pending.push({ e, tick, until: (tick + 2) / TICK_HZ + 1e-9, spoiled: false, sign: sign(e.team), mark })
        }
      }
    },
    // Call after `frame` and `events` for the same sample.
    settle(tick: number) {
      const ready = pending.filter(p => p.tick + 2 <= tick)
      if (!ready.length) return
      pending = pending.filter(p => p.tick + 2 > tick)
      for (const p of ready) resolve(p)
    },
    result() { return { skills, moments: marks } },
  }
}

// Wrap a built team's `value` hook: pass every call through, count what the
// chooser knew at each kick choice. One counter per team.
export function probe(built: { support: any, options: BrainOptions }, counts: TeamSkills) {
  const inner = built.options.value
  let last = -1
  return { support: built.support, options: { ...built.options, value(belief, option, facts) {
    if (!belief.restart) {
      if (belief.tick !== last) {
        last = belief.tick
        counts.kickChoices++
        for (const p of belief.others) if (p.team === belief.self.team) {
          counts.matesRemembered++
          if (p.age <= .6) counts.matesSeen++
        }
      }
      if (facts.receiver) counts.passOptions++
    }
    return inner ? inner(belief, option, facts) : facts.base
  } } as BrainOptions }
}

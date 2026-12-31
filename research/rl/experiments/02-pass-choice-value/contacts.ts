// Are the learned team's extra goals football or contact physics?
//
// Plays the learned team and the baseline team against the same opponent
// on the same openings from both sides and reports, for each arm:
//   - contacts, strikes and the arena's own exploit flags, as rates
//   - how each goal was scored: a clean shot, a shot that took another
//     contact on the way, or a goal with no shot behind it
//   - how much of the team's contact one player had
// Burst counts come from the arena's `flags`, so they are the same numbers
// the paired evaluation reports. Only the per-goal reading is added here.
//
//   node research/rl/experiments/02-pass-choice-value/contacts.ts --spec specs/final.json \
//     --split validation --count 32 --opponent baseline --audit --out logs/contacts-baseline.json
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { play3, type PlayOptions } from '../../core/arena.ts'
import { panel3 } from '../../core/plans.ts'
import { reportSides } from '../../core/report-sides.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: {
  spec: { type: 'string' }, split: { type: 'string', default: 'validation' }, count: { type: 'string', default: '32' },
  offset: { type: 'string', default: '0' }, opponent: { type: 'string', default: 'baseline' }, out: { type: 'string' },
  audit: { type: 'boolean' }, // also run the shared replay audit on every game (slower: keeps frames)
  stats: { type: 'boolean' }, // physical games for the manual simulation budget
} })
if (v.split === 'final') throw new RangeError('This tool inspects games. It must not be run on final seeds.')
const here = 'research/rl/experiments/02-pass-choice-value'
const baseline: TeamSpec = { label: 'baseline' }
const opponent = v.opponent === 'baseline' ? baseline : panel3.heldOut.find(t => t.label === v.opponent)
if (!opponent) throw new RangeError('Unknown opponent ' + v.opponent)
// --spec takes one file or a comma-separated list. Each is measured against the same opponent on the same openings.
const files = v.spec!.split(',')
const list = seeds('02-pass-choice-value', v.split as Split, Number(v.count), Number(v.offset))
let simulated = 0

type Goal = { seed: number, side: number, time: number, kind: 'clean' | 'deflected' | 'no-shot', range?: number, flight?: number,
  contactsBefore: number } // contacts by anyone in the half second before the scoring strike or, with no shot, before the goal

async function measure(team: TeamSpec) {
  const sum = { games: 0, goals: 0, conceded: 0, touches: 0, strikes: 0, shots: 0, contactBursts: 0, repeatStrikes: 0,
    concentratedGames: 0, topShare: 0, clean: 0, deflected: 0, noShot: 0, crowded: 0, cleanRange: 0, cleanFlight: 0,
    burstOwn: 0, burstMixed: 0, burstAfterShot: 0, burstBeforeGoal: 0, burstBeforeConceded: 0, burstAttackingThird: 0,
    opponentBursts: 0, burstOnePlayer: 0 }
  const goals: Goal[] = [], errors: Record<string, number> = {}, warnings: Record<string, number> = {}
  // What the player was asked to do when the fourth contact of a burst landed, and the same for every contact.
  const burstRequest: Record<string, number> = {}, contactRequest: Record<string, number> = {}
  // What the team does with its own restarts: the first strike after each, and goals that come straight from it.
  const restarts: Record<string, { taken: number, shot: number, goal: number }> = {}
  const play = (seed: number, side: 0 | 1, options: PlayOptions) =>
    side ? play3(opponent!, team, seed, options) : play3(team, opponent!, seed, options)
  simulated += await reportSides(team, opponent!, list, { events: true, audit: v.audit }, play, (r, side) => {
    const seed = r.seed
    for (const [code, n] of Object.entries(r.audit?.errors ?? {})) errors[code] = n + (errors[code] ?? 0)
    for (const [code, n] of Object.entries(r.audit?.warnings ?? {})) warnings[code] = n + (warnings[code] ?? 0)
    const sign = side ? -1 : 1, mine = r.metrics[side], flag = r.flags[side]
    sum.games++
    sum.goals += r.score[side]
    sum.conceded += r.score[1 - side]
    sum.touches += mine.touches
    sum.strikes += mine.strikes
    sum.shots += mine.shots
    sum.contactBursts += flag.contactBursts
    sum.repeatStrikes += flag.repeatStrikes
    if (flag.concentrated.length) sum.concentratedGames++
    const perPlayer = new Map<string, number>()
    const contacts = r.events!.filter(e => e.kind === 'strike' || e.kind === 'touch')
    for (const e of contacts) if (e.team === side) perPlayer.set(e.player!, 1 + (perPlayer.get(e.player!) ?? 0))
    for (const e of contacts) if (e.team === side) { const key = `${e.kind}:${e.action ?? 'none'}`; contactRequest[key] = 1 + (contactRequest[key] ?? 0) }
    const total = [...perPlayer.values()].reduce((a, b) => a + b, 0)
    if (total) sum.topShare += Math.max(...perPlayer.values()) / total
    r.events!.forEach((e, i) => {
      if (e.kind !== 'restart' || e.team !== side) return
      const row = restarts[e.restart ?? 'restart'] ??= { taken: 0, shot: 0, goal: 0 }
      row.taken++
      const first = r.events!.slice(i + 1).find(x => x.kind === 'strike' || x.kind === 'restart')
      if (first?.kind !== 'strike' || first.team !== side || first.action !== 'shoot') return
      row.shot++
      const next = r.events!.find(x => x.time > first.time + 1e-9 && (x.kind === 'strike' || x.kind === 'touch' || x.kind === 'goal' || x.kind === 'restart'))
      if (next?.kind === 'goal' && next.team === side) row.goal++
    })
    // The arena's burst rule, replayed so each burst can be placed: four contacts inside 0.1 s, counted when the fourth lands.
    sum.opponentBursts += r.flags[1 - side].contactBursts
    const recent: typeof contacts = []
    let mineBursts = 0
    for (const e of r.events!) {
      if (e.kind === 'restart') { recent.length = 0; continue }
      if (e.kind !== 'strike' && e.kind !== 'touch') continue
      while (recent.length && e.time - recent[0].time > .1 + 1e-8) recent.shift()
      recent.push(e)
      if (recent.length !== 4 || !recent.some(c => c.team === side)) continue
      mineBursts++
      if (recent.every(c => c.team === side)) sum.burstOwn++
      if (recent.every(c => c.player === e.player)) sum.burstOnePlayer++
      if (e.team === side) { const key = `${e.kind}:${e.action ?? 'none'}`; burstRequest[key] = 1 + (burstRequest[key] ?? 0) }
      else sum.burstMixed++
      if (contacts.some(c => c.team === side && c.kind === 'strike' && c.action === 'shoot' && c.time < e.time && e.time - c.time <= 1)) sum.burstAfterShot++
      if (r.events!.some(g => g.kind === 'goal' && g.team === side && g.time >= e.time && g.time - e.time <= 2)) sum.burstBeforeGoal++
      if (r.events!.some(g => g.kind === 'goal' && g.team !== side && g.time >= e.time && g.time - e.time <= 2)) sum.burstBeforeConceded++
      if (sign * e.position.x > 16 / 3) sum.burstAttackingThird++
    }
    if (mineBursts !== flag.contactBursts) throw new Error(`Burst replay disagrees with the arena on seed ${seed}: ${mineBursts} against ${flag.contactBursts}`)
    for (const g of r.events!.filter(e => e.kind === 'goal' && e.team === side)) {
      // The team's last shot strike in the four seconds before the goal, if any.
      const shot = contacts.filter(e => e.team === side && e.kind === 'strike' && e.action === 'shoot' && e.time <= g.time && g.time - e.time < 4).pop()
      if (!shot) {
        const before = contacts.filter(e => e.time <= g.time && g.time - e.time <= .5).length
        goals.push({ seed, side, time: g.time, kind: 'no-shot', contactsBefore: before })
        sum.noShot++
        if (before >= 3) sum.crowded++
        continue
      }
      const after = contacts.filter(e => e.time > shot.time + 1e-9 && e.time <= g.time).length
      const before = contacts.filter(e => e.time < shot.time - 1e-9 && shot.time - e.time <= .5).length
      const range = Math.hypot(sign * 16 - shot.position.x, shot.position.y)
      goals.push({ seed, side, time: g.time, kind: after ? 'deflected' : 'clean', range, flight: g.time - shot.time, contactsBefore: before })
      if (after) sum.deflected++
      else { sum.clean++; sum.cleanRange += range; sum.cleanFlight += g.time - shot.time }
      if (before >= 3) sum.crowded++
    }
  })
  const g = sum.games, contactsTotal = sum.touches + sum.strikes
  const round = (x: number, n = 3) => Math.round(x * 10 ** n) / 10 ** n
  return {
    games: g, goalsPerGame: round(sum.goals / g), concededPerGame: round(sum.conceded / g),
    contactsPerGame: round(contactsTotal / g, 2), touchesPerGame: round(sum.touches / g, 2), strikesPerGame: round(sum.strikes / g, 2),
    shotsPerGame: round(sum.shots / g, 2), contactBurstsPerGame: round(sum.contactBursts / g, 2),
    burstsPer100Contacts: round(100 * sum.contactBursts / (contactsTotal || 1), 2), repeatStrikes: sum.repeatStrikes,
    gamesWithConcentratedContacts: sum.concentratedGames, meanTopPlayerShare: round(sum.topShare / g),
    opponentBurstsPerGame: round(sum.opponentBursts / g, 2),
    bursts: { total: sum.contactBursts, allOwnContacts: sum.burstOwn, mixedWithOpponent: sum.burstMixed,
      withinOneSecondAfterOwnShot: sum.burstAfterShot, ownGoalWithinTwoSeconds: sum.burstBeforeGoal,
      concededWithinTwoSeconds: sum.burstBeforeConceded, inAttackingThird: sum.burstAttackingThird,
      allByOnePlayer: sum.burstOnePlayer, fourthContactRequest: burstRequest },
    contactsByRequest: contactRequest,
    ownRestarts: restarts,
    ...(v.audit ? { audit: { errors, warnings } } : {}),
    goals: { total: sum.goals, cleanShot: sum.clean, shotThenAnotherContact: sum.deflected, noShotBehindIt: sum.noShot,
      cleanShare: round(sum.clean / (sum.goals || 1)), scoredOutOfThreeOrMoreContactsInHalfASecond: sum.crowded,
      meanCleanShotRangeMetres: round(sum.cleanRange / (sum.clean || 1), 2), meanCleanShotFlightSeconds: round(sum.cleanFlight / (sum.clean || 1), 2) },
    goalList: goals,
  }
}

const name = (file: string) => file.replace(/^.*\//, '').replace(/\.json$/, '')
const arms: Record<string, Awaited<ReturnType<typeof measure>>> = { baseline: await measure(baseline) }
for (const file of files) arms[name(file)] = await measure(readSpec(resolve(here, file)))
const out = { opponent: opponent.label, split: v.split, seeds: [list[0], list[list.length - 1]], arms }
if (v.out) writeFileSync(resolve(here, v.out), JSON.stringify(out, null, 1) + '\n')
const brief = Object.fromEntries(Object.entries(arms).map(([id, { goalList, ...rest }]) => [id, rest]))
console.log(JSON.stringify({ opponent: out.opponent, split: out.split, seeds: out.seeds, arms: brief }))
if (v.stats) console.error(`Simulated ${simulated} games.`)

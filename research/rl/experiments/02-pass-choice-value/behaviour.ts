// What the learned team does differently, from match events. Plays each
// team against the same opponent on the same openings from both sides and
// reports per-game counts, shot distances and conversion.
//   node research/rl/experiments/02-pass-choice-value/behaviour.ts --spec specs/final.json --split validation --count 64 --out logs/behaviour.json
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { play3 } from '../../core/arena.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: {
  spec: { type: 'string' }, split: { type: 'string', default: 'validation' }, count: { type: 'string', default: '64' },
  offset: { type: 'string', default: '0' }, out: { type: 'string' },
} })
const here = 'research/rl/experiments/02-pass-choice-value'
const baseline: TeamSpec = { label: 'baseline' }
const learned = readSpec(resolve(here, v.spec!))
const list = seeds('02-pass-choice-value', v.split as Split, Number(v.count), Number(v.offset))
const bins = [0, 4, 8, 12, 16, 20, 40] // metres from the attacked goal

async function measure(team: TeamSpec) {
  const sum = { games: 0, goals: 0, conceded: 0, shots: 0, passes: 0, carries: 0, shotMetres: 0, passMetres: 0,
    shotsByRange: bins.slice(1).map(() => 0), goalsByRange: bins.slice(1).map(() => 0), firstShotSecond: 0, gamesWithShot: 0 }
  for (const seed of list) for (const side of [0, 1] as const) {
    const r = side ? await play3(baseline, team, seed, { events: true }) : await play3(team, baseline, seed, { events: true })
    const sign = side ? -1 : 1
    sum.games++
    sum.goals += r.score[side]
    sum.conceded += r.score[1 - side]
    let last: { range: number, time: number } | undefined, first = true
    for (const e of r.events!) {
      if (e.team !== side) continue
      if (e.kind === 'strike') {
        const range = Math.hypot(sign * 16 - e.position.x, e.position.y)
        if (e.action === 'shoot') {
          sum.shots++
          sum.shotMetres += range
          sum.shotsByRange[bins.findIndex((b, i) => i > 0 && range < b) - 1]++
          last = { range, time: e.time }
          if (first) { first = false; sum.firstShotSecond += e.time; sum.gamesWithShot++ }
        } else if (e.action === 'pass') sum.passes++
        else if (e.action === 'carry') sum.carries++
      } else if (e.kind === 'goal' && last && e.time - last.time < 4) {
        sum.goalsByRange[bins.findIndex((b, i) => i > 0 && last!.range < b) - 1]++
        last = undefined
      }
    }
  }
  const g = sum.games
  return { games: g, goalsPerGame: sum.goals / g, concededPerGame: sum.conceded / g, shotsPerGame: sum.shots / g,
    passesPerGame: sum.passes / g, carriesPerGame: sum.carries / g, meanShotMetres: sum.shotMetres / (sum.shots || 1),
    goalsPerShot: sum.goals / (sum.shots || 1), firstShotSecond: sum.firstShotSecond / (sum.gamesWithShot || 1),
    shotRangeBins: bins, shotsByRange: sum.shotsByRange.map(n => n / g), goalsFromShotsByRange: sum.goalsByRange.map(n => n / g) }
}

const out = { opponent: 'baseline', seeds: [list[0], list[list.length - 1]], baseline: await measure(baseline), learned: await measure(learned) }
const text = JSON.stringify(out, null, 1)
if (v.out) writeFileSync(resolve(here, v.out), text + '\n')
console.log(text)

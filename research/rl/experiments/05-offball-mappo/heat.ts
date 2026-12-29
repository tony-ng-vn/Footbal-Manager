// Where each shirt number stands, before and after. Plays the baseline and
// the learned team against the same opponent on the same openings from both
// sides and counts positions in two-metre cells of the team's attacking
// frame, split by which team has the ball. Also reports distance covered.
//
//   node research/rl/experiments/05-offball-mappo/heat.ts --candidate <spec> --count 64 --out <file>
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import { TICK_HZ } from '../../../../src/types.ts'
import { run3, type PlayOptions } from '../../core/arena.ts'
import { reportSides } from '../../core/report-sides.ts'
import { seeds } from '../../core/seeds.ts'
import { load, readSpec, type TeamSpec } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: {
  candidate: { type: 'string' }, baseline: { type: 'string' }, opponent: { type: 'string' },
  split: { type: 'string', default: 'validation' }, count: { type: 'string', default: '64' }, offset: { type: 'string', default: '0' },
  out: { type: 'string' }, stats: { type: 'boolean' },
} })
const here = new URL('.', import.meta.url).pathname
const candidate = readSpec(v.candidate ?? here + 'specs/final.json')
const baseline: TeamSpec = v.baseline ? readSpec(v.baseline) : { label: 'baseline' }
const opponent: TeamSpec = v.opponent ? readSpec(v.opponent) : { label: 'baseline' }
const list = seeds('05-offball-mappo', v.split as 'validation', Number(v.count), Number(v.offset))
const cell = 2, nx = 16, ny = 11

type Arm = { cells: Record<string, { attack: number[][], defend: number[][] }>, metres: Record<string, number>,
  offBallMetres: Record<string, number>, ticks: number, games: number, goals: number, conceded: number }
const blank = () => Array.from({ length: ny }, () => new Array<number>(nx).fill(0))
const arm = (): Arm => ({ cells: {}, metres: {}, offBallMetres: {}, ticks: 0, games: 0, goals: 0, conceded: 0 })

async function play(spec: TeamSpec, into: Arm) {
  const us = await load(spec), them = await load(opponent)
  const simulate = (seed: number, side: 0 | 1, options: PlayOptions) =>
    run3(side ? [them, us] : [us, them], seed, options)
  return reportSides(spec, opponent, list, { seconds: 60, frames: true }, simulate, (game, side) => {
    const sign = side ? -1 : 1
    into.games++
    into.goals += game.score[side]
    into.conceded += game.score[1 - side]
    for (const f of game.frames!) {
      if (f.restart) continue
      const holder = f.control === undefined ? undefined : f.players.find(p => p.id === f.control)
      into.ticks++
      for (const p of f.players) {
        if (p.team !== side) continue
        const key = String(p.number), step = Math.hypot(p.vx, p.vy) / TICK_HZ
        into.metres[key] = (into.metres[key] ?? 0) + step
        if (holder?.id !== p.id) into.offBallMetres[key] = (into.offBallMetres[key] ?? 0) + step
        if (!holder || holder.id === p.id) continue
        const slot = into.cells[key] ??= { attack: blank(), defend: blank() }
        const x = Math.min(nx - 1, Math.max(0, Math.floor((sign * p.x + nx * cell / 2) / cell)))
        const y = Math.min(ny - 1, Math.max(0, Math.floor((sign * p.y + ny * cell / 2) / cell)))
        slot[holder.team === side ? 'attack' : 'defend'][y][x]++
      }
    }
  })
}

const arms = { baseline: arm(), learned: arm() }
const baselineGames = await play(baseline, arms.baseline)
const learnedGames = await play(candidate, arms.learned)
const round = (o: Record<string, number>, games: number) => Object.fromEntries(Object.entries(o).map(([k, m]) => [k, +(m / games).toFixed(2)]))
const out = {
  experiment: '05-offball-mappo',
  note: 'Counts of 20 Hz observations in open play while another player has the ball. x runs from own goal (cell 0) to the opponent goal. Rows are y.',
  grid: { cell, nx, ny }, opponent: opponent.label, candidate: candidate.label,
  seeds: { split: v.split, first: list[0], last: list.at(-1), count: list.length }, gamesPerArm: arms.baseline.games,
  arms: Object.fromEntries(Object.entries(arms).map(([name, a]) => [name, {
    goalsPerGame: +(a.goals / a.games).toFixed(3), concededPerGame: +(a.conceded / a.games).toFixed(3),
    metresPerPlayerPerGame: round(a.metres, a.games), offBallMetresPerPlayerPerGame: round(a.offBallMetres, a.games),
    cells: a.cells,
  }])),
}
const text = JSON.stringify(out)
if (v.out) { writeFileSync(v.out, text + '\n'); console.error('wrote ' + v.out) } else console.log(text)
if (v.stats) console.error(`Simulated ${baselineGames + learnedGames} games.`)

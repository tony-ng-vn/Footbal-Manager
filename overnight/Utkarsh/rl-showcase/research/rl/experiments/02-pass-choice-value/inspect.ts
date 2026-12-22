// Small checks and clip finders for this experiment. Run from the repo root:
//   node research/rl/experiments/02-pass-choice-value/inspect.ts identity
//   node research/rl/experiments/02-pass-choice-value/inspect.ts diverge --left a.json --right b.json --first 280000000 --count 24
import { createHash } from 'node:crypto'
import { parseArgs } from 'node:util'
import { play3 } from '../../core/arena.ts'
import { panel3 } from '../../core/plans.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'
import { size } from './value.ts'

const [command, ...rest] = process.argv.slice(2)
const { values: v } = parseArgs({ args: rest, options: {
  left: { type: 'string' }, right: { type: 'string' }, away: { type: 'string' },
  first: { type: 'string' }, count: { type: 'string' }, side: { type: 'string' },
  spec: { type: 'string' }, opponent: { type: 'string' }, split: { type: 'string' }, offset: { type: 'string' }, stories: { type: 'string' },
} })
const here = 'research/rl/experiments/02-pass-choice-value'
const baseline: TeamSpec = { label: 'baseline' }
const zero: TeamSpec = { label: 'zero', modules: [{ hook: 'value', module: here + '/value.ts',
  params: { net: { layers: [{ w: [new Array(size).fill(0)], b: [0] }] } } }] }
const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16)

if (command === 'identity') {
  // A zero correction must replay the baseline match exactly, from either side.
  let same = 0
  const list = seeds('02-pass-choice-value', 'train', 6, 49_000_000)
  for (const seed of list) for (const side of [0, 1]) {
    const a = await play3(baseline, baseline, seed, { frames: true })
    const b = await play3(side ? baseline : zero, side ? zero : baseline, seed, { frames: true })
    const ha = digest([a.frames, a.events, a.score]), hb = digest([b.frames, b.events, b.score])
    if (ha !== hb) throw new Error(`seed ${seed} side ${side}: ${ha} != ${hb}`)
    same++
  }
  console.log(`identity ok: ${same} matches replay the baseline exactly with a zero correction`)
} else if (command === 'diverge') {
  // Same opening, two home teams. Report the first tick where an on-ball
  // choice differs and what each match did in the following seconds.
  const left = readSpec(v.left!), right = readSpec(v.right!), away = v.away ? readSpec(v.away) : baseline
  const first = Number(v.first), count = Number(v.count ?? 16), side = Number(v.side ?? 0)
  for (let seed = first; seed < first + count; seed++) {
    const a = side ? await play3(away, left, seed, { frames: true }) : await play3(left, away, seed, { frames: true })
    const b = side ? await play3(away, right, seed, { frames: true }) : await play3(right, away, seed, { frames: true })
    let at = -1
    for (let i = 0; i < a.frames!.length && at < 0; i++) {
      const x = a.frames![i].intents, y = b.frames![i].intents
      for (let k = 0; k < x.length; k++) {
        if (x[k].action !== y[k].action || x[k].swing !== y[k].swing ||
          Math.hypot((x[k].aim?.x ?? 0) - (y[k].aim?.x ?? 0), (x[k].aim?.y ?? 0) - (y[k].aim?.y ?? 0)) > 1e-9) {
          at = i
          const p = a.frames![i].players[k]
          const goals = (r: typeof a, from: number, to: number) => r.events!.filter(e => e.kind === 'goal' && e.time >= from && e.time <= to)
            .map(e => `${e.team === 0 ? 'home' : 'away'}@${e.time.toFixed(1)}`).join(',')
          const t = i / 20
          console.log(JSON.stringify({ seed, side, t, player: p.id,
            left: { action: x[k].action, aim: x[k].aim && [+x[k].aim!.x.toFixed(1), +x[k].aim!.y.toFixed(1)], goals15: goals(a, t, t + 15), score: a.score },
            right: { action: y[k].action, aim: y[k].aim && [+y[k].aim!.x.toFixed(1), +y[k].aim!.y.toFixed(1)], goals15: goals(b, t, t + 15), score: b.score } }))
          break
        }
      }
    }
    if (at < 0) console.log(JSON.stringify({ seed, side, same: true, score: a.score }))
  }
} else if (command === 'watch') {
  // The protocol asks to watch gained and lost openings before believing a number. This plays the learned team and the
  // baseline team at home against the same opponent on the same openings, ranks the openings by what the learned team
  // gained, and prints every strike and goal of the most gained and the most lost ones, both arms side by side.
  if (v.split === 'final') throw new RangeError('Final seeds are scored once and never inspected')
  const learned = readSpec(v.spec!), opponent = v.opponent && v.opponent !== 'baseline' ? panel3.heldOut.find(t => t.label === v.opponent)! : baseline
  const list = seeds('02-pass-choice-value', (v.split ?? 'validation') as Split, Number(v.count ?? 16), Number(v.offset ?? 0))
  const story = (r: Awaited<ReturnType<typeof play3>>) => r.events!.filter(e => e.kind === 'strike' || e.kind === 'goal')
    .map(e => e.kind === 'goal' ? `${e.time.toFixed(1)} GOAL ${e.team ? 'opp' : 'HOME'}` : `${e.time.toFixed(1)} ${e.team ? 'opp' : 'home'} ${e.action}`).join(' | ')
  const rows = []
  for (const seed of list) {
    const a = await play3(baseline, opponent, seed, { events: true }), b = await play3(learned, opponent, seed, { events: true })
    rows.push({ seed, baseline: a.score, learned: b.score, gain: (b.score[0] - b.score[1]) - (a.score[0] - a.score[1]), a: story(a), b: story(b) })
  }
  rows.sort((x, y) => y.gain - x.gain)
  console.log(`against ${opponent.label}, home side, ${list.length} openings: gained ${rows.filter(r => r.gain > 0).length}, equal ${rows.filter(r => !r.gain).length}, lost ${rows.filter(r => r.gain < 0).length}`)
  const n = Number(v.stories ?? 3)
  for (const r of [...rows.slice(0, n), ...rows.slice(-n)]) {
    console.log(`\nseed ${r.seed}: baseline arm ${r.baseline.join('-')}, learned arm ${r.learned.join('-')} (gain ${r.gain > 0 ? '+' : ''}${r.gain})`)
    console.log('  baseline arm: ' + r.a)
    console.log('  learned arm:  ' + r.b)
  }
} else {
  console.error('Usage: inspect.ts <identity|diverge|watch> [options]')
  process.exit(2)
}

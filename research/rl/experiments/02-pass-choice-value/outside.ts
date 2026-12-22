// Which games set the "furthest outside the pitch" flag, and does the shared replay audit object?
//   node research/rl/experiments/02-pass-choice-value/outside.ts --spec specs/final.json --opponent intermediate --count 64 --offset 64
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { play3 } from '../../core/arena.ts'
import { panel3 } from '../../core/plans.ts'
import { seeds, type Split } from '../../core/seeds.ts'
import { readSpec } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: { spec: { type: 'string' }, opponent: { type: 'string' }, split: { type: 'string', default: 'validation' },
  count: { type: 'string', default: '64' }, offset: { type: 'string', default: '0' }, above: { type: 'string', default: '1.3' } } })
if (v.split === 'final') throw new RangeError('Final seeds are scored once and never inspected')
const here = 'research/rl/experiments/02-pass-choice-value'
const team = readSpec(resolve(here, v.spec!)), opponent = panel3.heldOut.find(t => t.label === v.opponent) ?? { label: 'baseline' }
for (const seed of seeds('02-pass-choice-value', v.split as Split, Number(v.count), Number(v.offset))) for (const side of [0, 1] as const) {
  const r = side ? await play3(opponent, team, seed) : await play3(team, opponent, seed)
  if (Math.max(r.flags[0].outside, r.flags[1].outside) < Number(v.above)) continue
  const audited = side ? await play3(opponent, team, seed, { audit: true, frames: true }) : await play3(team, opponent, seed, { audit: true, frames: true })
  // Who was furthest out, when, and where the ball was.
  let worst = { out: 0, id: '', t: 0, x: 0, y: 0, ball: [0, 0], restart: false }
  for (const f of audited.frames!) for (const p of f.players) {
    const out = Math.max(Math.abs(p.x) - 16, Math.abs(p.y) - 11)
    if (out > worst.out) worst = { out, id: p.id, t: f.tick / 20, x: p.x, y: p.y, ball: [f.ball.x, f.ball.y], restart: !!f.restart }
  }
  console.log(JSON.stringify({ seed, learnedSide: side, score: r.score, outside: r.flags.map(f => +f.outside.toFixed(3)), audit: audited.audit,
    worst: { ...worst, out: +worst.out.toFixed(3), x: +worst.x.toFixed(1), y: +worst.y.toFixed(1), ball: worst.ball.map(n => +n.toFixed(1)) } }))
}

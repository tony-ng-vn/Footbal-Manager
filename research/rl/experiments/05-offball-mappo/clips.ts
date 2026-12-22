// Find demo openings where the learned team and the baseline visibly part
// ways. For each demo seed, play baseline v baseline and learned v baseline
// (learned at home) and list every goal with the passes that led to it, so a
// clip window and the off-ball runner to highlight can be chosen by watching.
//
//   node research/rl/experiments/05-offball-mappo/clips.ts --candidate <spec> --count 60
import { parseArgs } from 'node:util'
import { run3 } from '../../core/arena.ts'
import { seeds } from '../../core/seeds.ts'
import { load, readSpec, type TeamSpec } from '../../core/spec.ts'
import type { MatchEvent } from '../../../../src/small-match/model.ts'

const { values: v } = parseArgs({ options: {
  candidate: { type: 'string' }, opponent: { type: 'string' }, count: { type: 'string', default: '40' },
  offset: { type: 'string', default: '0' }, seconds: { type: 'string', default: '60' },
} })
const here = new URL('.', import.meta.url).pathname
const baseline: TeamSpec = { label: 'baseline' }
const opponent = await load(v.opponent ? readSpec(v.opponent) : baseline)
const arms = { baseline: await load(baseline), learned: await load(readSpec(v.candidate ?? here + 'specs/final.json')) }

// The scoring team's last few ball contacts before each goal.
function goals(events: MatchEvent[]) {
  return events.filter(e => e.kind === 'goal').map(goal => {
    const before = events.filter(e => e.time <= goal.time && e.time > goal.time - 12 && (e.kind === 'strike' || e.kind === 'control'))
    const chain = before.slice(-6).map(e => `${e.time.toFixed(1)} ${e.player} ${e.kind === 'strike' ? e.action : 'control'}`)
    return { time: +goal.time.toFixed(2), team: goal.team, chain }
  })
}

for (const seed of seeds('05-offball-mappo', 'demo', Number(v.count), Number(v.offset))) {
  const out: Record<string, unknown> = { seed }
  for (const [name, team] of Object.entries(arms)) {
    const game = run3([team, opponent], seed, { seconds: Number(v.seconds), events: true })
    out[name] = { score: game.score, passes: game.metrics[0].passes, direct: game.metrics[0].direct, goals: goals(game.events!) }
  }
  console.log(JSON.stringify(out))
}

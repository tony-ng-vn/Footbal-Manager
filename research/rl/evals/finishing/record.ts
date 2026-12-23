// Recordings of drill moments for the 3D stage (research/rl/media/hero.mjs), written by experiment
// 07's own recorder (drill.ts `record`), since the match recorder cannot play a drill chance. Both
// sides of a comparison run to the same second. Research only. From the repository root:
//   node --no-warnings research/rl/evals/finishing/record.ts --clips research/rl/evals/finishing/clips.json \
//     --out artifacts/rl-evals/evals-finishing/replays
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { episode, record } from '../../experiments/07-finishing-vs-keeper/drill.ts'
import { arm, type ArmName } from './chances.ts'

type Side = { label: string, arm: ArmName, legal?: boolean, recording: string }
type Clip = { id: string, format: string, seed: number, left: Side, right: Side, title?: string, caption?: string }

const { values: v } = parseArgs({ options: { clips: { type: 'string' }, out: { type: 'string' } } })
const clips: Clip[] = JSON.parse(readFileSync(v.clips!, 'utf8')).filter((c: Clip) => c.format === 'drill')
for (const c of clips) {
  // Record both sides on to the later of the two decisive moments plus a second and a half.
  const ends = [c.left, c.right].map(s => { const a = arm(s.arm); return episode(c.seed, a.arm, { limit: !!s.legal, brain: a.brain }).seconds })
  const until = Math.min(9.5, Math.max(...ends) + 1.5)
  for (const s of [c.left, c.right]) {
    const out = join(v.out!, s.recording)
    if (existsSync(out)) continue
    const a = arm(s.arm)
    const r = record({ seed: c.seed, arm: a.arm, options: { limit: !!s.legal, brain: a.brain, until }, label: s.label, caption: c.caption,
      out, experiment: 'rl-evals/finishing' })
    console.log(JSON.stringify({ clip: c.id, side: s.label, out, end: r.end, direct: r.direct, to: r.to }))
  }
}

// Build the `best` 3v3 stack by the rule registered in EVAL.md, on selection
// seeds 1,121,000,000 to 1,121,000,063 only. Greedy, one owner per decision:
// start from the champion, try 05's positions in place of 08's off-ball genes,
// try the finisher, try 06's gaze or 10's lookAround. A step is kept only if
// its paired mean gain over the current stack exceeds its standard error.
//   node research/rl/evals/small/select.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SmallSpec } from './game.ts'
import { heldOut, m, paired, playArm, range } from './lib.ts'
import { byId } from './policies.ts'

const seeds = range(1_121_000_000, 64)
const champion = byId('league-champion').spec
const dna = (champion.modules![0].params as { dna: Record<string, number> }).dna
const offball = byId('offball').spec.modules![0], gaze = byId('gaze').spec.modules![0]
const finisher = byId('finisher').spec.finisher!
// 08's on-ball genes with its off-ball genes at the hand-written defaults (genes.json), so 05 owns positions.
const onBall = { ...dna, range: 7, depth: .42, push: 0, width: 0, line: 0 }

const log: unknown[] = []
const arms = new Map<string, Awaited<ReturnType<typeof playArm>>>()
const play = async (spec: SmallSpec) => {
  const key = JSON.stringify(spec)
  if (!arms.has(key)) arms.set(key, await playArm(spec, seeds, heldOut, { label: 'select ' + spec.label }))
  return arms.get(key)!
}

let current: SmallSpec = { ...champion, label: 'Best 3v3 stack' }
let parts = ['08 league champion (all genes)']
async function step(name: string, candidates: { part: string, drop?: string, spec: SmallSpec }[]) {
  const base = await play(current)
  const tried = []
  for (const c of candidates) tried.push({ ...c, result: paired(await play(c.spec), base, m.gd) })
  tried.sort((a, b) => b.result.mean - a.result.mean)
  const top = tried[0], kept = top.result.mean > top.result.se
  log.push({ step: name, current: parts.slice(), tried: tried.map(t => ({ part: t.part, gainOverCurrent: t.result })), kept: kept ? top.part : null })
  console.error(name, tried.map(t => `${t.part}: ${t.result.mean} ± ${t.result.se}`).join('; '), kept ? 'KEPT ' + top.part : 'not kept')
  if (kept) {
    current = top.spec
    if (top.drop) parts = parts.map(p => p === top.drop ? p.replace('(all genes)', '(on-ball genes)') : p)
    parts.push(top.part)
  }
}

await step('positions', [{ part: '05 off-ball positions', drop: '08 league champion (all genes)',
  spec: { ...current, modules: [{ ...champion.modules![0], params: { dna: onBall } }, offball] } }])
await step('finisher', [{ part: '07 finisher', spec: { ...current, finisher } }])
await step('gaze', [
  { part: '06 gaze', spec: { ...current, modules: [...current.modules!, gaze] } },
  { part: '10 lookAround', spec: { ...current, lookAround: true } },
])

const best: SmallSpec = { label: 'Best 3v3 stack', ...current }
best.label = 'Best 3v3 stack'
const here = import.meta.dirname
writeFileSync(resolve(here, 'specs/best.json'), JSON.stringify(best, null, 1) + '\n')
writeFileSync(resolve(here, 'selection.json'), JSON.stringify({ rule: 'EVAL.md, Evaluation 4', seeds: { first: seeds[0], last: seeds.at(-1), count: seeds.length },
  opponents: heldOut.map(o => o.label), metric: 'goal difference per one-minute game, paired against the current stack, pooled over the held-out panel, both sides',
  components: parts, steps: log, games: arms.size * seeds.length * heldOut.length * 2 }, null, 1) + '\n')
console.error('best =', parts.join(' + '))

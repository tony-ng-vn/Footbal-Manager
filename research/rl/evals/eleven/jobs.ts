// Job lists for each phase of the eval, interleaved by seed so a stopped run
// still leaves every condition with the same seeds. From the repository root:
//   node --no-warnings research/rl/evals/eleven/jobs.ts <headline|transfer|openings|best|followup> > plan.json
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Job } from './play.ts'
import { conditions, reference, specPath } from './specs.ts'

export const seeds = Array.from({ length: 24 }, (_, i) => 1_110_000_000 + i)
export const full = 5400, opening = 900, snapshots = [900, 2700]
const headline = ['10-look-around', '01-evolved-plan', '09-place-contact']
export const transfer = ['06-gaze', '02-pass-value', '03-release-timing', '04-press-or-cover', '05-offball', '08-league-dna']
const key = (condition: string, side: string, seed: number, seconds: number) => `${condition}:${side}:${seed}:${seconds}`

function policy(id: string, side: 'possession' | 'pressing', seed: number, seconds: number, path = specPath(id, side)): Job {
  return { key: key(id, side, seed, seconds), condition: id, side, seed, seconds, snapshots: seconds === full ? snapshots : undefined,
    home: side === 'possession' ? path : reference('possession'), away: side === 'pressing' ? path : reference('pressing') }
}
export const referenceJob = (seed: number, seconds = full): Job => ({ key: key('reference', 'reference', seed, seconds),
  condition: 'reference', side: 'reference', seed, seconds, snapshots: seconds === full ? snapshots : undefined,
  home: reference('possession'), away: reference('pressing') })

// Keys already played in any rows file of this eval.
function played() {
  const dir = 'artifacts/rl-evals/evals-eleven/rows', done = new Set<string>()
  if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith('.jsonl'))
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) if (line) done.add(JSON.parse(line).key)
  return done
}

export function plan(phase: string): Job[] {
  const jobs: Job[] = []
  const styles = (id: string) => conditions.find(c => c.id === id)!.styles
  if (phase === 'headline') for (const seed of seeds) {
    jobs.push(referenceJob(seed))
    for (const side of ['possession', 'pressing'] as const)
      for (const id of headline) if (styles(id).includes(side)) jobs.push(policy(id, side, seed, full))
  } else if (phase === 'transfer') {
    // Amended before any transfer match: full matches, with the registered 15-minute openings as snapshots.
    for (const seed of seeds) for (const id of transfer) for (const side of styles(id)) jobs.push(policy(id, side, seed, full))
  } else if (phase === 'openings') {
    // Amendment 2: the registered 15-minute openings for every transfer seed whose full match was not played.
    // A full match's 15-minute snapshot is that opening, so seeds with a full match are not played again.
    const done = played()
    for (const seed of seeds) for (const id of transfer) for (const side of styles(id))
      if (!done.has(key(id, side, seed, full))) jobs.push(policy(id, side, seed, opening))
  } else if (phase === 'followup') {
    // Follow-up 1: the shoot-more control and the skills-only stack, then the full matches 02 and 06 still lack.
    for (const seed of seeds) for (const side of ['possession', 'pressing'] as const) {
      jobs.push(policy('shoot-more', side, seed, full))
      jobs.push(policy('best-skills', side, seed, full, `research/rl/evals/eleven/specs/${side === 'possession' ? 'best-skills' : 'best-skills-pressing'}.json`))
    }
    const done = played()
    for (const seed of seeds) for (const id of ['02-pass-value', '06-gaze']) for (const side of styles(id))
      if (!done.has(key(id, side, seed, full))) jobs.push(policy(id, side, seed, full))
  } else if (phase === 'best') {
    for (const seed of seeds) for (const side of ['possession', 'pressing'] as const)
      jobs.push(policy('best', side, seed, full, `research/rl/evals/eleven/specs/${side === 'possession' ? 'best' : 'best-pressing'}.json`))
  } else throw new RangeError('Unknown phase ' + phase)
  return jobs
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? '')).href) console.log(JSON.stringify(plan(process.argv[2]), null, 1))

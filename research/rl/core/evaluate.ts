// One deterministic evaluation batch from train/bridge.py. Send the entire
// job to the same pool that fingerprints and dispatches TypeScript requests.
import { readFileSync } from 'node:fs'
import { runJobs } from './pool.ts'
import type { Job } from './jobs.ts'

const jobs: Job[] = JSON.parse(readFileSync(0, 'utf8'))
const results = await runJobs(jobs, { workers: Number(process.argv[2]), cache: 'verified' })
process.stdout.write(JSON.stringify(results))

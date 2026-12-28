// One deterministic evaluation batch per line from train/bridge.py.
import { createInterface } from 'node:readline'
import { Pool } from './pool.ts'
import type { Job } from './jobs.ts'

const workers = Number(process.argv[2])
let pool = new Pool(workers)
try {
  for await (const line of createInterface({ input: process.stdin })) {
    // A new fingerprint alone would still leave old imports in live workers.
    if (!pool.sourcesCurrent()) {
      pool.close()
      pool = new Pool(workers)
    }
    const jobs: Job[] = JSON.parse(line)
    const results = await pool.run(jobs, { cache: 'verified' })
    process.stdout.write(JSON.stringify(results) + '\n')
  }
} finally { pool.close() }

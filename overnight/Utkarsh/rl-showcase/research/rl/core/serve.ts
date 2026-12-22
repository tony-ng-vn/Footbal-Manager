// JSON lines on stdin and stdout: {"id": n, "job": {...}} in,
// {"id": n, "result": {...}} or {"id": n, "error": "..."} out, in order.
// Start one process per CPU worker. Used by pool.ts and train/bridge.py.
import { createInterface } from 'node:readline'
import { runJob } from './jobs.ts'

const write = (data: unknown) => new Promise<void>(done => process.stdout.write(JSON.stringify(data) + '\n', () => done()))
for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue
  let id: unknown
  try {
    const request = JSON.parse(line)
    id = request.id
    await write({ id, result: await runJob(request.job) })
  } catch (error) {
    await write({ id, error: error instanceof Error ? error.stack ?? error.message : String(error) })
  }
}

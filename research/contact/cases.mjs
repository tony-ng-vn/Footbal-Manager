// Fixed movement requests. A setup describes the run, never its result.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { contactDistance } from '../../src/small-match/model.ts'
import { approach,contest,drill,receive,rolling,withRunners } from './drills.ts'
import { recorder } from './recorder.mjs'

export const examples = {
  pass:approach(),miss:approach(.25),unreachable:approach(1.5),
  soft:{ ...receive(),ball:rolling(.86,0,-1.2) },
  defender:approach(0,2.4),contest:contest(),stationary:receive(),
}

if (import.meta.main) {
  const run = await recorder()
  const results = {}
  for (const [name,opening] of Object.entries(examples)) {
    let baseline
    for (const n of new Set([opening.players.length,2,3,6,22])) {
      const { replay,hits,rows } = run(drill(withRunners(opening,n)))
      const path = replay.frames.map(f=>f.ball)
      if (baseline) {
        assert.deepEqual(hits,baseline.hits)
        assert.deepEqual(path,baseline.path)
        continue
      }
      baseline = { path,hits }
      // The nearest 120 Hz endpoint is a clearance estimate only.
      const gaps = rows.filter(s=>s.ball).map(s=>{
        const a = s.boots[0], b = s.ball.position
        return Math.hypot(a.x-b.x,a.y-b.y)-contactDistance
      })
      results[name] = { hits,nearest:Math.min(...gaps),samples:gaps.length }
      console.log(name,hits.length,hits[0]?.time,results[name].nearest)
    }
  }
  const reversed = contest()
  reversed.players.reverse()
  const other = run(drill(reversed))
  const ordered = hits => hits.map(({ index,...record })=>record)
  assert.deepEqual(ordered(results.contest.hits),ordered(other.hits))
  await mkdir('artifacts/contact',{recursive:true})
  await writeFile('artifacts/contact/cases.json',JSON.stringify(results)+'\n')
}

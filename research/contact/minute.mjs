// Existing unassisted regression game. No conclusions about a full fixture.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir,writeFile } from 'node:fs/promises'
import { DT } from '../../src/physics/types.ts'
import { comparison } from './comparison.mjs'

const [mode,...seeds] = process.argv.slice(2)
const { run,make } = await comparison(mode)
const { makeBrain } = await import('../../src/small-match/player.ts')
const { support } = await import('../../src/small-match/team.ts')
const { simulate } = await import('../../src/small-match/engine.ts')
const { audit } = await import('../small-match/evaluation/audit.ts')
const digest = x=>hash('sha256',JSON.stringify(x))
await mkdir('artifacts/contact',{recursive:true})

for (const seed of seeds.map(Number)) {
  assert(Number.isSafeInteger(seed))
  const brain = makeBrain(support)
  const options = { seed,brains:[brain,brain],motor:()=>make(new Map()) }
  const { replay,hits,rows } = run({ options })
  const replayHash = digest(replay)
  assert.equal(digest(simulate(options)),replayHash)
  const { errors,warnings,longestRestart,peakContacts } = audit(replay)
  const previous = new Map()
  let peak = 0, jump = 0, at
  for (const r of rows) {
    if (!r.start) continue
    for (const [i,b] of r.end.entries()) {
      const vx = (b.x-r.start[i].x)/DT, vy = (b.y-r.start[i].y)/DT
      peak = Math.max(peak,Math.hypot(vx,vy))
      const last = previous.get(i)
      if (last?.step===r.step-1) {
        const dv = Math.hypot(vx-last.vx,vy-last.vy)
        if (dv>jump) {
          jump = dv
          at = { step:r.step,player:r.players[i].id }
        }
      }
      previous.set(i,{vx,vy,step:r.step})
    }
  }
  const summary = { mode,seed,replayHash,score:replay.frames.at(-1).score,
    strikes:hits.filter(h=>h.kind==='strike').length,impulses:hits.length,
    maxMismatch:Math.max(0,...hits.map(h=>h.mismatch)),peak,jump,at,longestRestart,peakContacts,errors,warnings }
  console.log(JSON.stringify(summary))
  await writeFile('artifacts/contact/minute-'+mode+'-'+seed+'.json',JSON.stringify({summary,hits,replay})+'\n')
  if (errors.length) process.exitCode = 1
}

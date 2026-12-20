// Necessary condition only. Two hip positions too far apart rule out a
// fixed ankle at a specified height. Passing this test cannot prove balance.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { DT,RADIUS } from '../../src/physics/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { fitted,forwardLimit,supportSpan } from './reach.mjs'
import { recorder } from './recorder.mjs'

const run = await recorder()
const { play } = await import('../../src/small-match/index.ts')
const { makeBrain } = await import('../../src/small-match/player.ts')
const { support } = await import('../../src/small-match/team.ts')
const { motor } = await import('../../src/small-match/movement.ts')
const reference = fitted()
const limit = forwardLimit(reference.lowHip,RADIUS)-(contactDistance-RADIUS)
const digest = x=>hash('sha256',JSON.stringify(x))

function intervals(rows,hz,hits) {
  const bouts = []
  for (const [i,p] of rows[0].players.entries()) {
    const strikes = hits?.filter(h=>h.index===i && h.kind==='strike')
    const plant = k=>(rows[k].raw ?? rows[k].boots)[i].plant
    for (let first=0; first<rows.length;) {
      const sign = plant(first)
      let last = first
      while (last+1<rows.length && plant(last+1)===sign) last++
      if (sign) {
        const start = rows[first].players[i], end = rows[last].players[i]
        assert.equal(p.id,end.id)
        const span = supportSpan(start,end)
        const chord = Math.min(...span.map(s=>s.chord))
        const ceiling = Math.max(...span.map(s=>s.hipCeiling??0))
        const time = k=>rows[k].tick ?? rows[k].step+1
        let peak = 0
        for (let k=first;k<=last;k++) peak=Math.max(peak,rows[k].players[i].speed)
        bouts.push({ id:p.id,start:time(first)/hz,end:time(last)/hz,chord,ceiling,peak,
          clipped:first===0 || last===rows.length-1,
          strikes:strikes?.filter(h=>h.step>=first && h.step<=last).map(h=>h.eventIndex) })
      }
      first = last+1
    }
  }
  return bouts
}

function stats(bouts,archive=false) {
  const below = h=>bouts.filter(b=>b.ceiling<h)
  const strikes = rows=>rows.reduce((n,b)=>n+b.strikes.length,0)
  const counts = { n:bouts.length,excluded:below(reference.lowHip).length,
    lower:below(.76).length,impossible:below(reference.ankleHeight).length }
  return archive ? counts : { ...counts,strikes:strikes(bouts),excludedStrikes:strikes(below(reference.lowHip)) }
}

await mkdir('artifacts/contact',{recursive:true})
console.log('Leg and clip, metres',reference.leg,reference.lowHip,'flat centre limit',limit)
for (const arg of process.argv.slice(2)) {
  let rows,hz,hits,sha256
  const archive = arg.endsWith('.gz')
  if (archive) {
    // Sampled persistence only. Support can change within one frame.
    const input = await readFile(arg)
    const recording = JSON.parse(gunzipSync(input))
    rows = recording.frames
    hz = recording.hz
    sha256 = hash('sha256',input)
  } else {
    const seed = Number(arg)
    assert(Number.isSafeInteger(seed))
    const brain = makeBrain(support)
    const result = run({ options:{ seed,brains:[brain,brain],motor } })
    sha256 = digest(result.replay)
    assert.equal(sha256,digest(play(seed)))
    rows = result.rows
    hits = result.hits
    hz = 1/DT
    assert(rows.every((r,k)=>r.step===k))
  }
  const bouts = intervals(rows,hz,hits)
  if (hits) assert.equal(stats(bouts).strikes,hits.filter(h=>h.kind==='strike').length)
  const complete = bouts.filter(b=>!b.clipped)
  const label = archive?'archive':arg
  const count = stats(complete,archive)
  console.log(label,hz,'Hz',bouts.length-complete.length,'clipped',count)
  await writeFile('artifacts/contact/support-'+label+'.json',JSON.stringify({sha256,hz,bouts})+'\n')
}

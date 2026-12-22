// Reprint a few already sampled grid points using the frozen comparison.
// Run from the repository root with node --input-type=module on stdin.
import assert from 'node:assert/strict'
import { reference } from './src/eleven/match.ts'
import { actor, casts, hz, impulse, paired, reader } from './research/phase1/animation/grounding/rig.mjs'
import { measure } from './research/phase1/animation/grounding/geometry.mjs'
const data=[]
for(const [seed,id,start,end,control] of [[83167,'away-8',221,222,11.033333333333333],[2201,'home-10',213,214,10.9]]){
  const game=reference(seed)
  const {pair}=paired(game)
  const read=pair.map((a,i)=>reader(casts[i],a,game))
  const relevant=pair[0].events.filter(e=>e.player===id&&e.time>=start/hz-.1&&e.time<=end/hz+.25)
  const rows=[]
  const ticks=[...new Set([...Array.from({length:7},(_,i)=>start+i/6),control*hz,...relevant.map(e=>e.time*hz)])].sort((a,b)=>a-b)
  for(const t of ticks){
    const frames=read.map(f=>f(t).frame)
    assert.deepEqual(frames[0].ball,frames[1].ball)
    const i=frames[0].players.findIndex(p=>p.id===id)
    const pairPose=frames.map((f,k)=>measure(actor(casts[k],f,id),f,i))
    const events=relevant.filter(e=>Math.abs(t-e.time*hz)<1e-8)
    rows.push({tick:t,seconds:t/hz,event:events.map(e=>e.kind),impulse:events.some(impulse),ball:frames[0].ball,
      surfaces:pairPose.map(p=>p.feet.map(f=>f.gap)),low:pairPose.map(p=>p.feet.map(f=>f.low)),kick:pairPose.map(p=>p.kick)})
  }
  data.push({seed,id,relevant,rows})
}
console.log(JSON.stringify(data,null,2))

// Run from a clean Joint or stop-only export, with the matching evidence directory.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {advance} from './src/small-match/turf.ts'
import {DT} from './src/physics/types.ts'
const [file,spec]=process.argv.slice(2)
const a=JSON.parse(readFileSync(file))
const magnitude=p=>Math.hypot(p.x,p.y,p.z)
function impulseCopy(q) {
 const p=structuredClone(q.raw)
 for(const key of ['velocity','spin'])for(const axis of 'xyz')p[key][axis]=Math.fround(p[key][axis])
 return p
}
const list=[]
for(let i=1;i<a.observed.length;i++){
 const g=a.observed[i-1],h=a.observed[i]
 if(h.step!==g.step||!g.impulses.some(x=>x.strike)||!h.impulses.some(x=>x.strike))continue
 const elapsed=(h.dt-g.dt)*DT
 assert(elapsed>0)
 const draw=impulseCopy(g),down=draw.velocity.z
 const calm=structuredClone(draw)
 calm.velocity.z=0
 function free(ball,time){
  const bounced=advance(ball,{surface:'dry',wind:{x:0,y:0,z:0}},time)
  ball.spin.z=Math.fround(ball.spin.z)
  return bounced
 }
 const event=free(draw,elapsed);free(calm,elapsed)
 const errors=[]
 for(const key of ['position','velocity','spin'])for(const axis of 'xyz')errors.push(Math.abs(draw[key][axis]-h.incident[key][axis]))
 const max=Math.max(...errors)
 assert(max<1e-9,'same-step state mismatch '+max)
 const before=magnitude(g.raw.velocity),after=magnitude(draw.velocity),flat=magnitude(calm.velocity)
 list.push({step:g.step,elapsed,down,event,before,after,flat,max})
}
console.log(JSON.stringify({seed:a.seed,version:spec,source:createHash('sha256').update(readFileSync(file)).digest('hex'),list}))

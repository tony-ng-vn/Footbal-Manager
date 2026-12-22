import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {test} from 'node:test'
const {P}=process.env
const {advance}=await import(resolve('src/physics/motion.ts'))
const {interval}=await import(resolve('research/phase1/encounter/duel.mjs'))
const read=name=>JSON.parse(readFileSync(P+'/'+name))
test('a supported downward impulse must leave the moving toe',()=>{
  const recur=[]
  for (const {id,c,pos} of read('receipts/floor-probe.json').rows) {
    const b=structuredClone(c.outgoing)
    advance(b,{surface:'dry',wind:{x:0,y:0,z:0}},1e-9)
    const d=['x','y','z'].map((a,i)=>c.incident.position[a]+(i===2?.11:0)-pos[i])
    const rate=d.reduce((s,x,i)=>s+x*(b.velocity['xyz'[i]]-c.velocity['xyz'[i]]),0)/Math.hypot(...d)
    if(rate<0) recur.push([id,rate])
  }
  assert.deepEqual(recur,[])
})
test('an intervening toe must be resolved before returning the remaining interval',()=>{
  const {frames:[a,b],first}=read('encounter/solver-witness.json'), hits=[]
  const paths=a.poses.map((u,i)=>({id:u.id,a:u,b:b.poses[i]}))
  const result=interval(a.k,a.ball,paths,hits)
  assert.deepEqual(hits[0],first)
  assert.deepEqual(result.ball,b.ball)
  assert.equal(hits.length,2,JSON.stringify(result.issues))
})

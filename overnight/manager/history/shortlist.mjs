import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const load=job=>JSON.parse(readFileSync(process.env.R+'/one-setting-'+job+'.json'))
const open=load('p01')
const all=Array.from({length:8},(_,i)=>load('batch'+i))
for(const r of all){assert.equal(r.patch,open.patch);assert.equal(r.script,open.script)}
const rows=all.flatMap(b=>b.data).sort((a,b)=>a.seed-b.seed)
assert.deepEqual(rows.map(v=>v.seed),Array.from({length:32},(_,i)=>9898000+i))
const short=q=>q&&[q.player,q.kind,q.action,q.time.toFixed(4)].join(' ')
for (const r of rows.slice(0,-1)){
 const p=r.panel.find(p=>p.team===1&&p.key==='direct')
 if(!p.firstRequest)continue
 const s=p.firstRequest,x=s.actors[0]
 const gap=Math.min(...x.obs.opponents.filter(o=>!o[3]).map(o=>Math.hypot(x.p.x-o[1],x.p.y-o[2])))
 console.log(r.seed, s.second,x.id,s.actors.length,gap.toFixed(2),x.u.action,x.v.action, s.nextDifferent?'DIFF':'same',s.next.map(short).join(' / '),s.previous?.kind)
}

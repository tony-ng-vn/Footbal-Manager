// Geometry diagnostic only. Do not edit support admission, replace a group
// in a game or run a simultaneous-contact solver with a new tolerance.
import {read,save,v,DT,at,dot,minus,mag,scale,vecAt,url,digest} from './probe.mjs'
import {sample,flight} from './reference.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {impact}=await import(url('src/physics/strike.ts'))
const {passive}=await import(url('src/small-match/rules/compression.ts'))
const raw=f=>JSON.parse(gunzipSync(readFileSync(new URL(f+'.json.gz',import.meta.url))))
const gaps=JSON.parse(read('motor-evidence.json')).negative.filter(t=>t.category==='prior')
const archived=raw('qualified-burst-raw').filter(r=>r.mode==='live'&&r.row.name==='unified')
const findings=[]
function check(key,g){
 assert.equal(g.loads.length,2)
 const s=g.loads.find(h=>h.prior&&h.gap>1e-6)
 const other=g.loads.find(h=>h!==s)
 assert(other&&Math.abs(other.gap)<1e-7)
 assert(['touch','strike'].includes(other.kind))
 const q=g.q,u=g.u
 const d=s.d/Math.hypot(s.n.x,s.n.y)
 const x=q.position.x-d*s.n.x,y=q.position.y-d*s.n.y
 const a=v(x-u*DT*s.swept.x,y-u*DT*s.swept.y)
 const b=v(x+(1-u)*DT*s.swept.x,y+(1-u)*DT*s.swept.y)
 const before=sample(q.position,vecAt(a,b,u))
 assert(Math.abs(before.gap-s.gap)<1e-12)
 // One isolated positive-closing face with the stock impulse and rounding.
 const single=structuredClone(q)
 const inward=dot(minus(other.foot,single.velocity),other.normal)
 assert(inward>0)
 assert(other.kind==='strike'?impact(single,other.foot,other.normal):impact(single,other.foot,other.normal,passive.rebound,passive.friction))
 for(const p of [single.velocity,single.spin])for(const k in p)p[k]=Math.fround(p[k])
 const follow=flight(single,a,b,u,1,at,'cylinder',1024)
 const singleClosing=dot(minus(s.swept,single.velocity),before.n)
 const delay=follow.first===null?null:(follow.first-u)*DT
 const r={key,step:g.step,u,support:s.id,other:other.id,otherKind:other.kind,gap:s.gap,appliedNs:s.size,normalNs:s.Jn,initialClosing:s.actual,otherClosing:inward,
   closingAfterIsolatedHit:singleClosing,delay,firstAfterIsolatedHit:follow.first,atApplied:before,continuation:follow,actualGroup:g,single,a,b}
 findings.push(r)
 console.log(key,g.step,s.id,'gap um, J, closing, isolated new closing, delay us',...[s.gap*1e6,s.size,s.actual,singleClosing,delay===null?-1:delay*1e6].map(n=>n.toFixed(7)))
}
for(const r of gaps)check(r.r.key,r.g)
for(const r of archived)for(const g of r.groups.filter(g=>g.loads.some(h=>h.prior&&h.gap>1e-6)))check('1158-'+r.row.prefix,g)
save('returns.json',findings)

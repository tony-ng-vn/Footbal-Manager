import {v,DT,at,vecAt,D,BR,H,RADIUS as R,load,digest,save} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import {play,mirror,ball,boot,player,command,oracle} from './controls.mjs'
import assert from 'node:assert/strict'
const [,,label,...names]=process.argv
const api=await load(names)
const results=[]
for(const surface of ['rim','ground','seam','cap'])for(const sign of [-1,1])for(const gap of [-.0004,-1e-6,-1e-15,0,1e-15,1e-6])for(const rise of [.02,.2,-.4]){
 const x=surface==='ground'?D+gap:surface==='cap'?.065:surface==='seam'?D+gap:BR+.6*(R+gap)
 const z=surface==='ground'?0:surface==='cap'?H+gap:surface==='seam'?H-R:H-R+.8*(R+gap)
 const q=mirror(ball(x,0,z,surface==='ground'||surface==='seam'?rise:0,0,surface==='ground'||surface==='seam'?0:rise),sign)
 const p=player(sign),a=boot(),b=boot(0,0,5)
 const {ref,opening,hit}=oracle(q,a,b,512)
 const start=sample(q.position,a)
 const rows=[]
 for(const name of names){
  const m=trialMeter(32),spent=new Set(),feet={start:[a],end:[b],ankles:new Map(),spent}
  const {out}=play(api.info[name],[q,[p],[command(p,b.swing)],feet,0],0,m)
  const got=!!m.loads.length
  const hold=surface==='cap'&&Math.abs(q.position.z-H)<1e-9&&rise>0&&out.ball.velocity.z===0&&out.ball.position.z===H
  rows.push({name,hold,got,miss:hit&&!got&&!hold,extra:!hit&&got,loads:m.loads,out:out.ball,spent:spent.size})
 }
 results.push({surface,sign,gap,rise,start,q,ref,opening,hit,rows})
}
for(const name of names)for(const surface of ['rim','ground','seam','cap']){
 const s=results.filter(t=>t.surface===surface&&t.sign===1)
 const failures=s.flatMap(t=>t.rows.filter(l=>l.name===name&&(l.miss||l.extra)).map(l=>[t.gap,t.rise,l.miss?'miss':'extra']))
 console.log(name,surface,JSON.stringify(failures))
}
save(label+'-reversal.json',results)

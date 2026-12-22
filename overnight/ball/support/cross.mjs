import {load,live,read,save,digest,DT,mag,dot,minus,scale,distance,vecAt,D,energy,spinE,MASS} from './probe.mjs'
import assert from 'node:assert/strict'
const [, , label='first', ...requested]=process.argv
const variants=requested.length?requested:['stock','r9']
const api=await load([...variants,'stock','r9'])
const saved=JSON.parse(read('../r9-anchors-pinned.json')).rows[0]
const rows=[],starts={}
for (const before of ['stock','r9']) {
  const cuts=label==='first'?[1152,1158,1161]:[1158]
  for(const cut of cuts){
    for(const after of variants) {
      const impacts=[], trace=[]
      let fixed,previous
      function observer(step,args){
        if(step<cut||step>=1230)return
        if(step===cut) {
          fixed=digest(args)
          const b=args[0]
          const nearest=args[1].map((p,i)=>[p.id,args[3].start[i],distance(args[3].start[i],b.position)-D,args[2][i].action]).sort((a,b)=>a[2]-b[2]).slice(0,2)
          starts[before+cut]??={fixed,ball:b,nearest}
          assert.equal(fixed,starts[before+cut].fixed)
        }
        return {
          impulse(u,ball,out,impulses,a,b,players) {
            const t=(step+u)*DT
            const loads=impulses.map(({index:i,foot,normal:n,change,strike})=>{
              const dv=change.z===undefined?minus(out.velocity,ball.velocity):change
              const j=scale(dv,MASS), travel=scale(minus(b[i],a[i]),1/DT)
              return {id:players[i].id,strike,gap:distance(ball.position,vecAt(a[i],b[i],u))-D,closing:dot(minus(foot,ball.velocity),n),
                swept:dot(minus(travel,ball.velocity),n),J:j,work:dot(j,foot),mismatch:dot(minus(foot,travel),n)}
            })
            impacts.push({time:t,step,u,pre:mag(ball.velocity),post:mag(out.velocity),spinIn:ball.spin,spinOut:out.spin,
              dK:energy(out)-energy(ball),dKspin:spinE(out)-spinE(ball),loads})
          },
          retained(ball,feet) {trace.push({step,ball,gaps:args[1].flatMap((p,i)=>['home-10','away-8'].includes(p.id)?[[p.id,distance(feet[i],ball.position)-D]]:[])})}
        }
      }
      const result=live(api,before,after,cut,observer,12)
      if(before===after) {
        const target=before==='stock'?saved.original:saved.candidate
        assert.equal(result.eventHash,target.eventHash)
        assert.equal(result.sampleHash,target.sampleHash)
      }
      assert(fixed)
      const hits=impacts.flatMap(x=>x.loads)
      assert.equal(hits.length,result.hits.filter(h=>h.time>=cut*DT&&h.time<1230*DT).length)
      const row={before,after,cut,startHash:fixed,preHash:result.preHash,sampleHash:result.sampleHash,
        peak:result.peak.peak,at:result.peak.start,impulses:hits.length,groups:impacts.length,
        strikes:hits.filter(h=>h.strike).length,totalNs:hits.reduce((a,h)=>a+mag(h.J),0),work:hits.reduce((a,h)=>a+h.work,0),
        dK:impacts.reduce((a,h)=>a+h.dK,0),dKspin:impacts.reduce((a,h)=>a+h.dKspin,0),maxSpeed:Math.max(...impacts.map(h=>h.post)),
        last:impacts.at(-1)?.time,endpoint:trace.at(-1)?.ball}
      const check=rows.find(r=>r.before===before&&r.cut===cut)
      if(check){assert.equal(row.preHash,check.preHash);assert.equal(row.startHash,check.startHash)}
      rows.push(row)
      console.log(before,after,cut,row.peak,row.at.toFixed(6),row.impulses,row.groups,row.strikes,...[row.totalNs,row.work,row.dK,row.dKspin,row.maxSpeed,row.last].map(x=>x.toFixed(5)))
      if(cut===1158)save(label+'-'+before+'-'+after+'.json',{impacts,trace})
    }
  }
}
save(label+'.json',{starts,rows})

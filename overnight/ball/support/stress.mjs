import assert from 'node:assert/strict'
import {load,traceTo,read,save,digest,v,H,D,BR,DT,MASS,at,url,energy,mag,distance,minus} from './probe.mjs'
import {meter} from './metrics.mjs'
const [, ,label,base,...names]=process.argv
const file=read('r9/controls.mjs').replaceAll("from '../../../src/","from '"+url('src')+"/").replaceAll("from '../../contact/","from '"+url('research/contact')+"/")
const {controls}=await import('data:text/javascript;base64,'+Buffer.from(file).toString('base64'))
const api=await load(['stock',...names])
const pitch={surface:'dry',wind:v()}
const foot=(x=0,y=0,swing=0)=>({x,y,phase:0,plant:-1,swing})
const runner=(facing=0,id='a')=>({id,team:id==='a'?0:1,number:8,x:0,y:0,vx:0,vy:0,keeper:false,facing})
const intent=(p,swing=0)=>({target:p,facing:p.facing,swing,action:swing?'pass':'hold',reason:'stress'})
const live=(p,vv,w=v())=>({position:p,velocity:vv,spin:w})
const rows=[]
for(const model of names) {
  const info=api.info[model]
  const oracle=controls(+base,api.info.stock.solve,info.solve)
  const negative=[]
  for(const [x,vx,vy] of [[.18,1,0],[.18,0,1],[.101,0,0],[.211,0,0]]) for(const swing of [0,5]) for(const z of [.124,.1200001,.12,.1199999,.119]){
    const p=runner(),f=foot(0,0,swing),spent=new Set(),ankles=new Map(),m=meter()
    let start=[f],ball=live(v(x,0,z),v(vx,vy,-1))
    for(let i=0;i<6;i++){
      const end=[f]
      info.recover(ankles,end,ball,start)
      const args=[ball,[p],[intent(p,swing)],{start,end,spent,ankles},0]
      const trace=m.observe(i,args);traceTo(trace)
      const result=info.solve(...args);trace.finish(result);traceTo()
      ball=result.ball;info.yieldToBall(ankles,end,ball);trace.retained(ball,end,ankles)
      start=end
    }
    negative.push({x,vx,vy,swing,z,events:m.hits.map(h=>[h.time,h.kind,h.closing,h.swept,h.gap]),end:ball})
  }
  const pairs=[]
  for(const z of [.121,.124,.127])for(const offset of [-.003,0,.003])for(const wall of ['exit','post','none']){
    const row=[]
    for(const s of [1,-1])for(const reversed of [false,true]){
      // The ball travels toward +x (or a half turn). A glancing block is just in front of a line or upright.
      const plane=wall==='exit'?16.11:wall==='post'?15.84:0,y=wall==='post'?2.05:0
      const x0=plane-.03925+offset
      const q=live(v(s*x0,s*y,z),v(s*10,0,-1))
      const ps=[runner(0,'near'),runner(0,'far')],fs=[foot(s*(x0+.06),s*(y+.205)),foot(s*(x0+.08),s*(y-.205))]
      if(reversed){ps.reverse();fs.reverse()}
      const out=info.solve(q,ps,ps.map(p=>intent(p)),{start:fs,end:fs,spent:new Set()},0,undefined,undefined,s,()=>true)
      row.push({s,reversed,exit:out.exit?.kind,post:out.frameHits?.[0]?.fraction,
        events:out.contacts.map(c=>[ps[c.index].id,c.fraction]),v:[s*out.ball.velocity.x,s*out.ball.velocity.y,out.ball.velocity.z]})
    }
    pairs.push({z,offset,wall,row,equal:row.every(r=>JSON.stringify([r.events,r.v,r.post,r.exit])===JSON.stringify([row[0].events,row[0].v,row[0].post,row[0].exit]))})
  }
  const tallies=oracle.map(q=>[q.kind,q.expected,q.baselineMiss,q.baselineFalse,q.rescues,q.losses,q.misses,q.false,q.gapOver1um,q.splitLoss,q.mirrorErrors,q.wrongKindOrSpent])
  const stats=negative.filter(r=>r.z===.124&&r.events.length).map(r=>[r.x,r.vx,r.swing,r.events[0][0]])
  console.log(model,'misorders',pairs.filter(p=>!p.equal).length,'next',JSON.stringify(stats),'oracle',JSON.stringify(tallies))
  rows.push({model,oracle,negative,pairs})
}
save(label+'-stress.json',rows)

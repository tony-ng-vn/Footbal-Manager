import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const C=process.env.C,O=process.env.O
const lab=await import(C+'/lab.mjs')
const {sha,url,sub,scale,length,audit,dot,m,M,v,ball,r,foot}=lab
const {coupled}=await lab.direct()
const {recovery,rebound}=await import(url('src/small-match/rules/pressure.ts'))
const old=readFileSync(C+'/stress.mjs','utf8')
const stress=url(C+'/stress.mjs')
const s=old.replace('first>=9866000&&first+count<=9867000&&count<=100','first===9873800&&count===100')
 .replace('function test(seed,family,input,cs,walls=[]) {','function test(seed,family,input,cs,walls=[]) { globalThis.exercise(seed,family,input,cs,walls);')
assert.notEqual(s,old)
const results={}
const fail=[]
function normalPre(c,incoming){return dot(sub(c.foot,incoming.velocity),c.normal)}
globalThis.exercise=(seed,family,input,cs,walls)=>{
 for(const stage of ['compression','support','partial']){
   const cap=stage==='partial'?cs.map(c=>{
      const prior={normal:c.normal,fraction:.1,speed:2}
      const u=normalPre(c,input)
      const base=c.strike?.65:.31
      return {...c,rebound:u>0?rebound(base,u,recovery(prior,c.normal,.51,.002)):base}
   }):cs
   const go=(b,rows,walls)=>coupled(b,rows,walls,stage==='partial'?'impact':stage)
   const out=go(input,cap,walls),z=audit(input,cap,out,walls)
   const count=results[stage]??={rows:0,loads:0,pushes:0,worst:{},fails:0}
   count.rows++;count.loads+=z.loads.length;count.pushes+=z.loads.filter(c=>c.Jn>1e-7).length
   const other=go(input,[...cap].reverse(),[...walls].reverse())
   const reflect=a=>v(-a.x,-a.y,a.z)
   const mirror=go(ball(reflect(input.velocity),reflect(input.spin)),cap.map(c=>({...c,normal:reflect(c.normal),foot:reflect(c.foot)})),walls.map(reflect))
   const eq=a=>a
   const diff=(alt,f)=>Math.max(length(sub(out.ball.velocity,f(alt.ball.velocity))),r*length(sub(out.ball.spin,f(alt.ball.spin))),
      ...out.changes.map(h=>length(sub(h.change,f(alt.changes.find(c=>c.index===h.index).change)))))
   const errors={...z.errors,order:diff(other,eq),mirror:diff(mirror,reflect)}
   if(stage==='support')errors.friction=Math.max(...z.loads.map(h=>length(h.Jt)))
   for(const [k,x] of Object.entries(errors)){
     if(!count.worst[k]||x>count.worst[k].value) count.worst[k]={value:x,seed,family}
     if(x>(['friction','closing','cone'].includes(k)?1e-6:1e-8)){
      count.fails++
      if(fail.length<10)fail.push({k,x,seed,family,stage,input,cs,walls})
     }
   }
 }
}
const hook=registerHooks({load(id,ctx,next){if(id===stress)return {source:s,format:'module',shortCircuit:true};return next(id,ctx)}})
await import(stress);hook.deregister()
const slide=[]
for(const sign of [1,-1])for(const speed of [10,80]){
 const b=ball(v(0,sign*speed)),cs=[foot(0,v(1),v(10)),foot(1,v(-1),v(-10))]
 const a=coupled(b,cs),q=audit(b,cs,a)
 const Jn=10*(1+.31)*M,expected=sign*(speed-2*Math.min(.08*Jn,speed/(2/m+1/M))/m)
 assert(Math.abs(a.ball.velocity.y-expected)<1e-7)
 slide.push({sign,speed,vy:a.ball.velocity.y,expected,normal:q.loads.map(l=>l.Jn),tangent:q.loads.map(l=>l.Jt.y),slip:q.loads.map(l=>l.vt.y),errors:q.errors})
}
writeFileSync(O+'/direct-stage.json',JSON.stringify({inputs:sha(old),results,fail,slide},null,2))
console.error('additional stages',Object.values(results).map(r=>[r.rows,r.fails]),'slide',slide.map(s=>s.vy))

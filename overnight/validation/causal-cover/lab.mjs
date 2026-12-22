import assert from 'node:assert/strict'
const {K,P}=process.env
const {reference,stand,motor,omit,squadBrain,movement}=await import(K+'/game.ts')
const {assess,benefit}=await import(K+'/response.ts')
const {joint,laneGap,outlet}=await import(K+'/opportunity.ts')
const {gap}=await import(P+'/motion.ts')
const result=[]
for (const sign of [1,-1])for (const offset of [.9,.35]){
 const fixture=reference(), side=fixture.teams[0]
 const player=(team,number,x,y)=>({team,number,id:(team?'away-':'home-')+number,keeper:false,x:sign*x,y:sign*y,vx:0,vy:0,facing:-sign*Math.PI/2})
 const a=player(0,6,-6,offset), b=player(1,7,.35,.45), lane=player(1,9,-12,0)
 const others=[b,lane,player(0,4,-9,-3),player(0,8,-1,-1.6)]
 const ball={x:0,y:0,vx:0,vy:0}
 const beliefs=[],misses=[]
 const make=history=>squadBrain(0,sign,fixture.pitch,side.plan,new Map(side.roster.map(p=>[p.number,p])),v=>history.push(v))()
 const actual=make(beliefs), miss=make(misses)
 const fixed=stand(a)
 const branch=()=>({p:{...a},move:motor()})
 const live=branch(),hidden=branch(),held=branch(),stop=branch()
 const advance=(state,cmd)=>{for(let i=0;i<6;i++)state.move([state.p],[cmd],fixture.pitch)}
 const path=[]
 for(let t=1;t<=10;t++){
  const s={tick:t,ball,self:{...live.p},others,justTouched:false}
  const req=actual(s),alt=miss(omit(s,{tick:1,hide:'ball'}))
  const prior=movement(req,fixed), contrast=movement(req,alt)
  advance(live,req)
  advance(hidden,t<=3?alt:req)
  advance(held,fixed)
  advance(stop,stand(stop.p))
  path.push({t,req,alt,prior,contrast,body:gap(live.p,hidden.p),position:{...live.p},ballGap:gap(live.p,ball)})
 }
 const v=beliefs[0]
 const point=outlet(v,b.id,sign)
 const step={actual:live.p,arms:{held:held.p,stopped:stop.p,omitted:hidden.p}}
 const e={isolated:joint(v,b.id)&&!misses[0].ball,
   pairedRequest:path.slice(0,3).find(q=>q.contrast.changed)?.t??null,
   activeRequest:path.slice(0,3).find(q=>q.contrast.changed&&q.prior.changed&&gap(q.req.target,beliefs[q.t-1].self)>=.1)?.t??null,
   body:path.find(q=>q.body>=.02)?.t??null,complete:true,interaction:false,changedFromPrior:path.slice(0,3).some(q=>q.prior.changed),
   closed:benefit(step,a,p=>gap(p,ball)),lane:point?benefit(step,a,p=>laneGap(p,ball,lane)):null,alreadyScreening:point?.distance<=.55}
 result.push({sign,offset,point,minGap:Math.min(...path.map(q=>q.ballGap)),evidence:e,decision:assess(e),path})
}
console.log(JSON.stringify(result,null,2))
for(const r of result)assert(r.minGap>5&&r.decision.cueScreening===(r.offset>.55)&&!r.decision.closing)

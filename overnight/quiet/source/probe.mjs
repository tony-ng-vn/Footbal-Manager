// Synchronous, read-only hooks. No random draws, engine calls, controller writes or output overrides.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

const hash = data => createHash('sha256').update(data).digest('hex')
const jsonHash = o => hash(JSON.stringify(o))
const distance = (p,q) => Math.hypot(p.x-q.x,p.y-q.y)
const xy = p => [p.x,p.y]
const attack = (team,tick) => (1-2*team)*(tick<54000 ? 1 : -1)
const range = (ball,team,tick) => Math.hypot(52.5-attack(team,tick)*ball.x,ball.y)
const box = (ball,team,tick) => attack(team,tick)*ball.x>=36 && Math.abs(ball.y)<=20.16
const increment = (o,k,n=1) => {o[k]=(o[k]??0)+n}
const rank = (options,field) => options.reduce((a,x)=>!a||x[field]>a[field]?x:a,undefined)
const round = n => typeof n==='number'? Math.round(n*10000)/10000:n
const close = (x,y) => Math.abs(x-y)<1e-9
function nearest(players,team,b,back=0){
 let r
 for(const p of players){
  if(p.team===team)continue
  const x=p.x-p.vx*back,y=p.y-p.vy*back,d=Math.hypot(x-b.x,y-b.y)
  if(!r||d<r.d)r={id:p.id,d,x,y,age:p.age}
 }
 return r
}
// Recalculate the best projected blocker on a shot. Pressure around the current
// ball is a different input and must never be substituted for lane risk.
function blocker(defenders,start,end){
 const dx=end.x-start.x,dy=end.y-start.y,L=Math.hypot(dx,dy)||1
 let risk=0,id,detail
 for(const p of defenders){
  const along=Math.max(0,Math.min(L,((p.x-start.x)*dx+(p.y-start.y)*dy)/L))
  const seconds=along/12, lead=Math.min(.35,seconds)
  const gap=Math.hypot(p.x+p.vx*lead-start.x-dx*along/L,p.y+p.vy*lead-start.y-dy*along/L)
  const z=(1-gap/(1.4+1.5*seconds))/(1+p.age)
  if(z>risk){risk=z;id=p.id;detail={gap,seconds,age:p.age,projected:xy(p)}}
 }
 return {risk,id,...detail}
}
function passValue(d,v){
 const gain=Math.max(-10,Math.min(18,v.advance))*(.09+.15*d)
 return 1.4+(1.75-1.2*d)*v.room+gain-.48*v.seconds-.5*Math.max(0,v.metres-30)+(v.dead?1:0)-2*v.age
}
function band(rows){
 const out={choices:rows.length,considered:0,targets:0,chosen:0,commanded:0,commandTicks:0,shotTouches:0,
  shotStrikes:0,plansWithStrike:0,otherWinners:{},wouldSwitch:0,wouldGainShot:0,wouldLoseShot:0,
  shotBestBeforeCosts:0,shotBestBeforeRisk:0,privatePressure:0,realOpponentUnder3:0,staleBall:0}
 for(const r of rows){
  const shoot=r.action==='shoot'
  if(r.nShot){out.considered++;out.targets+=r.nShot}
  if(r.pressure>0)out.privatePressure++
  if(r.trueNear.d<3)out.realOpponentUnder3++
  if(r.age)out.staleBall++
  if(r.preCost==='shoot')out.shotBestBeforeCosts++
  if(r.preRisk==='shoot')out.shotBestBeforeRisk++
  if(r.switch)out.wouldSwitch++
  if(!shoot&&r.alternate==='shoot')out.wouldGainShot++
  if(shoot&&r.alternate!=='shoot')out.wouldLoseShot++
  if(!shoot){increment(out.otherWinners,r.action);continue}
  out.chosen++
  if(r.cmd)out.commanded++
  out.commandTicks+=r.cmd
  out.shotTouches+=r.touch
  out.shotStrikes+=r.strikes
  if(r.strikes)out.plansWithStrike++
 }
 return out
}
function summarize(rows){
 const live=rows.filter(r=>!r.dead)
 return {all:band(rows),restart:band(rows.filter(r=>r.dead)),live:band(live),
  within15:band(live.filter(r=>r.range<=15)),within20:band(live.filter(r=>r.range<=20)),
  within25:band(live.filter(r=>r.range<=25)),box:band(live.filter(r=>r.box)),
  physicalWithin20:band(live.filter(r=>r.trueRange<=20)),physicalBox:band(live.filter(r=>r.trueBox)),
  nearest:live.reduce((n,r)=>Math.min(n,r.range),Infinity)}
}
function spill(rows){
 const lines=['tick,player,dead,x,y,age,range,realRange,box,realBox,pressure,seenD,actualD,targets,bestShot,shotBenefit,shotCost,shotRisk,chosen,value,pass,carry,preCost,preRisk,alt,switch,firstCmd,lastCmd,nCmd,nTouch,nStrike,releaseIndex,ctrl,firstAction,firstNearId']
 for(const r of rows){
  lines.push([r.tick,r.id,+r.dead,...r.ball,r.age,r.range,r.trueRange,+r.box,+r.trueBox,r.pressure,
   r.near?.d,r.trueNear.d,r.nShot,r.shot?.utility,r.shot?.benefit,r.shot?.cost,r.shot?.risk,r.action,r.winner?.utility,
   r.pass?.utility,r.carry?.utility,r.preCost,r.preRisk,r.alternate,+r.switch,r.firstCmd,r.lastCmd,r.cmd,r.touch,r.strikes,r.releaseIndex,
   r.control,r.firstAction,r.trueNear.id].map(round).join(','))
 }
 writeFileSync('choices.csv.gz',gzipSync(lines.join('\n')+'\n',{level:5}),{flag:'wx'})
}
export function openProbe(c,initial){
 const dir=process.env.QUIET_INPUT
 const read=name=>JSON.parse(readFileSync(dir+'/'+name+'.json'))
 const audit=JSON.parse(readFileSync(process.env.QUIET_AUDIT))
 const saved=read('summary'),extra0=read('extra'),passed=read('passed')
 assert.equal(initial,readFileSync(dir+'/fixture.json','utf8'))
 const tape=JSON.parse(gunzipSync(readFileSync(dir+'/events.json.gz')))
 const contactIDs=tape.flatMap((x,i)=>['touch','strike'].includes(x.kind)?[i]:[])
 const choices=[],byID=new Map(),actions={},physical={},samples=[],shots=[],entryInfo=[],errors={}
 const choiceHash=createHash('sha256'),motorHash=createHash('sha256')
 let active=false,clock=-1,options=[],facts,idx=0,newRows=[],armed=[],calls=0,plays=0,dummies=0,optionCount=0
 let shotRiskChecks=0,passChecks=0,scoreChecks=0,commandTicks=0,pressed=0,realPress=0,ballAge=0
 const entryIDs=new Set(audit.entryRows.map(x=>x.arrival))
 const id=(tick,p)=>tick+'/'+p
 const miss=label=>increment(errors,label)
 const shotMap=new Map()
 const probe={
  armed:false,
  clock(tick,end){
   clock=tick;active=tick<end
   if(active){if(tick!==plays)miss('tick');plays++}else dummies++
  },
  outlet(direct,room,advance,seconds,metres,age,dead){
   if(active)facts={direct,room,advance,seconds,metres,age,dead}
  },
  option(k,base,delay,benefit,cost,risk,utility,receiver,start,end,defenders){
   if(!active)return
   optionCount++
   const o={action:k.action,aim:xy(k.aim),base,delay,benefit,cost,risk,utility,preRisk:benefit-cost,alt:utility}
   if(k.action==='shoot'){
    o.blocker=blocker(defenders,start,end)
    if(!close(o.blocker.risk,risk))miss('risk')
    shotRiskChecks++
   }
   if(receiver){
    const v=facts
    o.receiver=receiver.id;o.valueInputs=v
    if(!v||!close(passValue(v.direct,v),benefit))miss('pass')
    else o.alt=passValue(v.direct===.32?.65:.32,v)-cost-5*risk
    passChecks++;facts=undefined
   }
   if(!close(benefit-cost-5*risk,utility))miss('utility')
   options.push(o)
  },
  pick(view,k){
   if(!active)return
   const {tick,self,ball:b,restart,others}=view
   const pid=self.id, team=self.team, key=id(tick,pid)
   if(clock!==tick||byID.has(key))miss('pickID')
   const winner=rank(options,'utility'),alt=rank(options,'alt')
   if(winner&&(winner.action!==k.action||winner.aim[0]!==k.aim.x||winner.aim[1]!==k.aim.y))miss('winner')
   const seen=others.filter(p=>p.team!==team)
   const pressure=Math.max(0,...seen.map(p=>1-distance(b,p)/3-p.age))
   const s=options.filter(o=>o.action==='shoot'),shot=rank(s,'utility')
   const d=range(b,team,tick),opening=Math.abs(52.5-attack(team,tick)*b.x)/(d||1)
   if((opening>.15)!==!!shot)miss('angle')
   if(shot){
    const expected=10.8-.6*d-5*(1-opening)
    if(!close(expected,shot.base)||!close(expected+.18*Math.min(distance(b,kPoint(shot)),20),shot.benefit))miss('shot')
    scoreChecks++
   }
   function kPoint(o){return {x:o.aim[0],y:o.aim[1]}}
   const row={tick,id:pid,team,dead:!!restart,ball:xy(b),age:b.age,ballVelocity:[b.vx,b.vy],self:xy(self),range:d,
    box:box(b,team,tick),opening,pressure,near:nearest(others,team,b),opponents:seen.length,nShot:s.length,
    shot,pass:rank(options.filter(o=>o.action==='pass'),'utility'),carry:rank(options.filter(o=>o.action==='carry'),'utility'),
    winner,action:k.action,reason:k.reason,preCost:rank(options,'benefit')?.action,preRisk:rank(options,'preRisk')?.action,
    alternate:alt?.action??k.action,switch:winner!==alt,cmd:0,touch:0,strikes:0}
   if(d<=25||k.action==='shoot'){
    row.shotOptions=s.map(o=>[o.aim[1],o.benefit,o.cost,o.risk,o.utility])
    row.timeline=[];row.impacts=[]
   }
   // Keep all fresh choices and digest every scored alternative. No input here is passed back.
   choiceHash.update(JSON.stringify([tick,pid,xy(b),b.age,pressure,options,k.action,xy(k.aim)])+'\n')
   choices.push(row);byID.set(key,row);newRows.push(row);options=[]
  },
  frame({frame:f,period,halfEnd}){
   const tick=f.tick
   if(tick!==clock||period!==(tick>=54000?2:1)||!!halfEnd!==(tick===54000))miss('frameClock')
   if(!active)return
   if(tick===54000)shotMap.clear()
   for(const r of newRows){
    r.trueNear=nearest(f.players,r.team,f.ball)
    r.trueRange=range(f.ball,r.team,tick);r.trueBox=box(f.ball,r.team,tick)
    r.control=f.control;r.trueBall=xy(f.ball)
    if(r.pressure>0)pressed++
    if(r.trueNear.d<3)realPress++
    if(r.age)ballAge++
    if(!r.age&&!close(r.range,r.trueRange))miss('freshBall')
    if(r.action==='shoot')shotMap.set(r.id,r)
   }
   newRows=[];armed=[]
   for(let i=0;i<22;i++){
    const p=f.players[i],q=f.intents[i],boot=f.boots[i]
    calls++
    increment(actions,q.action)
    const r=q.chosenAt===undefined?undefined:byID.get(id(q.chosenAt,p.id))
    if(q.chosenAt!==undefined&&!r)miss('intentNotLinked')
    if(q.chosenAt===tick&&r)r.firstAction=q.action
    if(r?.timeline){
     const old=r.timeline.at(-1)
     if(!old||old.action!==q.action||old.swing!==q.swing||old.end+1!==tick){
      r.timeline.push({start:tick,end:tick,action:q.action,swing:q.swing,reason:q.reason,bootStart:boot.swing})
     }else old.end=tick
    }
    if(q.swing>0){
     commandTicks++
     if(!r||q.action!==r.action||q.chosenAt>tick)miss('command')
     else {
      r.cmd++;r.firstCmd??=tick;r.lastCmd=tick
      if(q.action==='shoot')armed.push([i,r])
     }
    }else if(q.action==='shoot')miss('unpoweredShoot')
    const prev=shotMap.get(p.id)
    if(prev&&r!==prev){
     if(!prev.firstInterruption)prev.firstInterruption={tick,action:q.action,reason:q.reason,chosenAt:q.chosenAt,boot:boot.swing,ball:xy(f.ball)}
     if(r||tick-prev.tick>100)shotMap.delete(p.id)
    }
   }
   probe.armed=armed.length!==0
  },
  motor(step,boots,players,ball){
   for(const [i,r] of armed){
    const b=boots[i],p=players[i]
    // These are diagnostic endpoints before the sweep. Only hit() establishes an impulse.
    const d=distance(b,ball.position)
    const m=r.motor??={steps:0,maxSwing:0,planted:0,minGap:Infinity}
    m.steps++;m.maxSwing=Math.max(m.maxSwing,b.swing)
    if(b.plant)m.planted++
    if(d<m.minGap){m.minGap=d;m.step=step;m.swing=b.swing}
    motorHash.update(JSON.stringify([r.tick,p.id,step,b.swing,b.plant,d])+'\n')
   }
  },
  hit(e,h,step,players,boots,q){
   const index=contactIDs[idx++], x=tape[index]
   if(!x||x.time!==e.time||x.kind!==e.kind||x.player!==e.player||x.decisionTick!==e.decisionTick||e.action!==q.action||
      step<6*clock||step>=6*(clock+1)||e.decisionTick!==clock||!close(e.time,(step+h.fraction)/120))miss('contactClock')
   const commanded=q.swing>0
   const r=q.chosenAt===undefined?undefined:byID.get(id(q.chosenAt,e.player))
   if(e.kind==='strike'&&commanded&&(!r||r.action!==e.action))miss('release')
   if(e.kind==='strike'&&e.action==='shoot'&&!commanded)miss('residualShot')
   increment(physical,e.kind+'_'+(commanded?'command':'noCommand'))
   if(e.kind==='strike'&&!commanded)increment(physical,'residual_'+e.action)
   if(e.action==='shoot')increment(physical,'shotLabel_'+e.kind)
   if(commanded&&r){
    if(e.kind==='strike'){r.strikes++;r.releaseIndex??=index}
    else r.touch++
   }
   if(r?.impacts||entryIDs.has(index)||e.action==='shoot'){
    const v=h.incident.velocity
    const item={index,t:e.time,tick:clock,step,substep:step%6,fraction:h.fraction,player:e.player,kind:e.kind,
     action:e.action,chosenAt:q.chosenAt,command:q.swing,boot:boots[h.index].swing,plant:boots[h.index].plant,prepared:h.prepared,
     xy:xy(e.position),incomingSpeed:Math.hypot(v.x,v.y,v.z),resultSpeed:e.speed,
     trueNear:nearest(players,e.team,e.position,(1-h.fraction)/120)}
    if(r?.impacts)r.impacts.push(item)
    if(e.action==='shoot')shots.push(item)
    if(entryIDs.has(index))entryInfo.push(item)
   }
  },
  close({data,extra,starts,events,changes,paths}){
   // Never export diagnostic claims unless all sealed outputs and internal joins agree.
   assert.deepEqual(starts,passed.start)
   for(const k of ['eventHash','coachHash','finalHash','score','counts','tick','events','samples'])assert.deepEqual(data[k],saved[k],k)
   assert.equal(jsonHash(events),hash(gunzipSync(readFileSync(dir+'/events.json.gz'))))
   assert.equal(jsonHash(changes),hash(readFileSync(dir+'/changes.json')))
   assert.equal(jsonHash(paths),passed.path)
   assert.deepEqual(data.score,audit.score)
   for(const k of ['frameHash','samples','boundary','frameHits','maxGap','maxGapEnd'])assert.equal(extra[k],extra0[k],k)
   assert.equal(idx,contactIDs.length);assert.equal(entryInfo.length,entryIDs.size)
   assert.equal(calls,108000*22);assert.equal(plays,108000);assert.equal(dummies,2)
   assert.equal(options.length,0);assert.equal(newRows.length,0)
   assert.equal(choices.filter(r=>!r.firstAction).length,0)
   assert.deepEqual(errors,{})
   assert.equal(choices.reduce((a,r)=>a+r.strikes,0),physical.strike_command)
   const all=summarize(choices),bySide=[0,1].map(i=>summarize(choices.filter(r=>r.team===i)))
   assert.equal(all.all.shotStrikes,audit.shotIndices.length)
   assert.deepEqual(shots.filter(x=>x.kind==='strike').map(x=>x.index),audit.shotIndices)
   const shotChoices=choices.filter(r=>r.action==='shoot')
   const sorted=choices.filter(r=>!r.dead&&r.shot).sort((a,b)=>a.range-b.range||a.tick-b.tick||a.id.localeCompare(b.id))
   const example=sorted.find(r=>r.action==='shoot')??sorted[0]
   const positive=shots.find(x=>x.kind==='strike')
   const digest={allOptions:choiceHash.digest('hex'),shotMotor:motorHash.digest('hex')}
   const out={verified:true,identity:{seed:c.seed,mode:data.mode,hashes:audit.hashes,score:data.score,coachChanges:changes.length,
    samples:extra.samples,pathSamples:paths.length,frameHits:extra.frameHits,events:idx,starts:jsonHash(starts)},
    checks:{calls,plays,dummies,optionCount,shotRiskChecks,passChecks,scoreChecks,commandTicks,pressed,realPress,ballAge,errors},
    digest,seconds:data.elapsed,actions,physical,all,bySide,example,
    closestEvaluation:sorted[0].tick,firstReleased:positive&&byID.get(id(positive.chosenAt,positive.player)),
    shotPlans:shotChoices.map(r=>({tick:r.tick,id:r.id,range:r.range,dead:r.dead,first:r.firstAction,firstCmd:r.firstCmd,
     lastCmd:r.lastCmd,cmd:r.cmd,touch:r.touch,releases:r.strikes,releaseIndex:r.releaseIndex,
     motor:r.motor,interruption:r.firstInterruption})),shots,entryInfo}
   spill(choices)
   writeFileSync('trace.json',JSON.stringify(out),{flag:'wx'})
   console.log(data.mode,c.seed,JSON.stringify(all.all),JSON.stringify(all.within20),JSON.stringify(physical))
  }
 }
 return probe
}

import assert from 'node:assert/strict'
import {read,ball,v,sha,DT,sub,length,rng} from '../lab.mjs'
import {D,isolated,traceData,variant,hashes,plain} from './trace.mjs'
import {f,setup,cases,normalize} from './controls.mjs'
const label=process.argv[3]||'anchors'
const first=+process.argv[4],count=+process.argv[5]
const negative=JSON.parse(read('negative-1176.json'))
const starts=traceData('burst-starts').saved.filter(g=>[1158,1160].includes(g.step))
const anchors=[...starts.map(g=>({...g,tag:g.source+g.step})),{...negative,tag:'negative1176',inputHash:negative.hash}]
function decode(s) {
  const args=structuredClone(s.inputs)
  args[3].spent=new Set(args[3].spent)
  args[3].ankles=new Map(args[3].ankles)
  for(let i=5;i<8;i++)if(args[i]===null)args[i]=undefined
  assert.equal(sha(args),s.inputHash)
  return args
}
const xy=(a,sign)=>({...a,x:a.x*sign,y:a.y*sign})
function partner(args,sign,rev) {
  const [b,players,commands,q,last,restart,pitch,home]=structuredClone(args)
  assert(!restart)
  const ids=players.map((p,i)=>i)
  if(rev)ids.reverse()
  const angle=a=>sign===1?a:a+(a>0?-Math.PI:Math.PI)
  for(const key of ['velocity','position','spin'])b[key]=xy(b[key],sign)
  const ps=ids.map(i=>({...xy(players[i],sign),vx:sign*players[i].vx,vy:sign*players[i].vy,facing:angle(players[i].facing)}))
  const brain=ids.map(i=>({...commands[i],target:xy(commands[i].target,sign),facing:angle(commands[i].facing)}))
  const feet={start:ids.map(i=>xy(q.start[i],sign)),end:ids.map(i=>xy(q.end[i],sign)),
    spent:new Set([...q.spent].map(i=>ids.indexOf(i))),ankles:new Map([...q.ankles].map(([i,p])=>[ids.indexOf(i),xy(p,sign)]))}
  return [b,ps,brain,feet,last,undefined,pitch,sign*home]
}
const results=[],failures=[],detail={},summary={attempts:0,finite:0,mirrors:0,orders:0,symmetryErrors:0,cap:0,exceptions:0,
  open:0,duplicates:0,noRoot:0,maxFreshGap:0,maxRepeatedGap:0,maxTimeError:0,maxGroups:0,afterGap:0,physicalErrors:0}
function compactTrial(name,args,step,sign,rev,base,save=false) {
  summary.attempts++
  let item
  try {item=isolated(args,step,8)}
  catch(e){
    if(!String(e).includes('did not converge'))throw e
    summary.exceptions++
    if(!rev&&sign===1)summary.cap++
    failures.push({name,sign,rev,hash:sha(args),error:String(e)})
    return 'failed'
  }
  const s=item.summary,stats=s.support
  const view=normalize(item,args,sign)
  const hash=sha(view)
  if(rev)summary.orders++
  if(sign===-1)summary.mirrors++
  summary.finite++
  if(base&&hash!==base) {
    summary.symmetryErrors++
    failures.push({name,sign,rev,hash,base,error:'mirror or reorder'})
  }
  if(!rev&&sign===1) {
    const loads=item.groups.flatMap(g=>g.loads)
    const repeated=loads.filter(h=>h.prior!==undefined&&h.prior>=step*DT-1e-12)
    const report={name,input:sha(args),hash,raw:s.all.raw,groups:s.groups,afterGap:stats.sameStepAfterGap,
      onsets:s.all.onsets,repeat:s.all.passiveRepeats100ms,sustained:s.all.sustained,
      frame:s.postHits,wall:item.groups.filter(g=>g.frame).length,zero:s.zeroPassive,
      open:stats.open,maxGap:stats.maxOpen,noRoot:stats.noPhysicalRoot,duplicates:stats.duplicates,
      maxRepeatedGap:Math.max(0,...repeated.map(h=>h.gap)),
      maxFreshGap:stats.maxChordGap,maxTimeError:stats.maxTimeMismatch,
      impulseError:Math.max(0,...Object.values(s.errors)),spent:item.spent.length,
      first:item.groups[0]?.b.velocity,final:item.result.ball.velocity}
    results.push(report)
    summary.maxGroups=Math.max(summary.maxGroups,s.groups)
    for(const key of ['open','duplicates','afterGap','noRoot'])summary[key]+=report[key]
    for(const key of ['maxFreshGap','maxRepeatedGap','maxTimeError'])summary[key]=Math.max(summary[key],report[key])
    if(report.impulseError>1e-5)summary.physicalErrors++
    if(save)detail[name]={...report,contacts:view.hits,groups:item.groups.map(g=>({step:g.step,u:g.u,
      after:g.b,energy:g.dK,loads:g.loads.map(h=>({id:h.id,trigger:h.trigger,gap:h.gap,J:h.J,Jn:h.Jn,u0:h.u0,u1:h.u1,cause:h.cause,event:h.event,check:h.check})),
      fixed:g.frame?.J,unused:g.unused.map(h=>h.id)}))}
  }
  return hash
}
function run(name,build,k=0,save=false){
  let base
  for(const [s,rev] of [[1,false],[1,true],[-1,false],[-1,true]]) {
    const args=build(s,rev)
    const value=compactTrial(name,args,k,s,rev,base,save)
    base??=value
  }
}
function blocked(gap,remaining,speed=3) {
  return [ball(),[f(-D-.1*(DT-remaining),0,speed,.1),f(D+gap,0,0,0,0,Math.PI,'B')]]
}
if(label==='anchors'){
  Object.assign(cases,{short:blocked(.001,.0009),long:blocked(.001,.006)})
  for(const [name,[input,feet]] of Object.entries(cases))run(name,(s,rev)=>setup(input,feet,s,rev),0,true)
  for(const a of anchors){
    const values=decode(a)
    run(a.tag,(s,rev)=>s===1&&!rev?structuredClone(values):partner(values,s,rev),a.step,true)
  }
} else {
  assert(['dev','fresh'].includes(label))
  assert(count<=32 && (label==='dev'?first===9866500:first===9866600))
  for(let seed=first;seed<first+count;seed++){
    const random=rng(seed),S=()=>2*random()-1
    const gap=.0008+.0004*random(),speed=2.8+1.2*random()
    for(const [tag,t] of [['early',.0006],['later',.006]]) {
      const [input,feet]=blocked(gap,t,speed)
      run(seed+'-'+tag,(s,rev)=>setup(input,feet,s,rev))
    }
    const left=1+4*random(),right=1+4*random()
    const width=.0001+.0035*random()
    const q=ball(v(.08*S(),.35*S()),v(0,0,5*S()))
    const pin=[f(-D,0,0,left),f(D+width,0,0,-right,0,Math.PI,'B')]
    run(seed+'-pin',(s,rev)=>setup(q,pin,s,rev))
    for(const a of anchors.filter(g=>g.step===1160)){
      const values=decode(a),b=values[0]
      b.position.x+=.0008*S();b.position.y+=.0008*S()
      b.velocity.x+=.10*S();b.velocity.y+=.10*S()
      b.spin.z+=2*S()
      for(let i=0;i<values[1].length;i++)if(['home-10','away-8'].includes(values[1][i].id)) {
        values[3].end[i].x+=DT*.10*S();values[3].end[i].y+=DT*.10*S()
      }
      run(seed+'-'+a.tag,(s,rev)=>partner(values,s,rev),a.step)
    }
  }
}
const out={variant,hashes,label,summary,failures,results,detail}
console.log(JSON.stringify(out))
console.error(variant,label,JSON.stringify(summary),'first failures',JSON.stringify(failures.slice(0,2)))
if(variant==='both'&&(summary.exceptions||summary.open||summary.duplicates||summary.physicalErrors||summary.symmetryErrors))process.exitCode=1

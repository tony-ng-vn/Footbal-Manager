import {readFileSync} from 'node:fs'
import {crossing} from './crossing.mjs'
// Node only. Tap the unrounded impulse and actual sweep at fa0d8af.
// Use the ordinary module too to check that observation has no effect.
import assert from 'node:assert/strict'
import {inject,stock,read,sha,version,url,source,path,DT,m,r,M,ball,v,foot,add,sub,dot,
  length,scale,motion,audit,material,impact} from '../lab.mjs'
const {advance}=await import(url('src/small-match/turf.ts'))
const {contactDistance:D}=await import(url('src/small-match/model.ts'))
const {give,bootHeight:H}=await import(url('src/small-match/ankle.ts'))
const baseContact='src/small-match/rules/contact.ts',engine='src/small-match/engine.ts',match='src/eleven/match.ts'
const newCaller=process.env.CALLER==='new'
export const caller=newCaller?readFileSync('artifacts/phase1/compression/caller/'+baseContact,'utf8'):stock(baseContact)
export const variant=(version.model==='stock'?(newCaller?'caller':'reference'):(newCaller?'both':'solver'))
export const hashes={solver:version.hash,caller:sha(caller)}
const dry={surface:'dry',wind:v()}
export const traceData=name=>JSON.parse(read('../ball/support/'+name+'.json'))
const format=source=>({shortCircuit:true,format:'module-typescript',source})
const swap=(s,a,b)=>{assert.equal(s.split(a).length,2,'Check source at '+a);return s.replace(a,b)}
const tr='globalThis.compressionTrace'
function load(id,ctx,next) {
  if(id===url(baseContact)) return format(caller)
  if(id===url(match)+'?tap') return format(swap(stock(match),"/engine.ts'","/engine.ts?tap'"))
  if(id===url(engine)+'?tap') {
    let s=swap(stock(engine),"./rules/contact.ts'","./rules/contact.ts?tap'")
    s=swap(s,'const result = stepBall(',`const result = ${tr}.run(step, stepBall, `)
    s=swap(s,'      yieldToBall(ankles, boots, ball, pitch)\n      if (restartPlay',`      yieldToBall(ankles, boots, ball, pitch)
      ${tr}.keep(step, ball, boots)
      if (restartPlay`)
    return format(s)
  }
  if(id===url(baseContact)+'?tap') {
    // Only add reads. Do not change numerical expressions, geometry or the recorded events.
    let s=caller
    const before=(str,expr)=>s=swap(s,str,tr+'.'+expr+'\n    '+str)
    before('elapsed += remaining * first','segment(ball, elapsed, elapsed + remaining * first, start, end)')
    before('ball = obstacle.ball','segment(ball, elapsed, elapsed + remaining * obstacle.frame.fraction, start, end)')
    before('result.ball = free','segment(ball, elapsed, exit?.fraction === undefined ? 1 : elapsed + remaining * exit.fraction, start, end)')
    before('if (!restart) supports(', 'candidates(hit.constraints)')
    before('const impulses = joint.changes.map','joint(joint, fixed)')
    before('ball = resolved.ball','group(elapsed, incident, resolved, start, end, players, hit.constraints)')
    return format(s)
  }
}
const stop=inject('',load)
export let plain,tapped,natural,watched
try {
  plain=(await import(url(baseContact))).stepBall
  tapped=(await import(url(baseContact)+'?tap')).stepBall
  natural=await import(url(match))
  watched=await import(url(match)+'?tap')
} finally {stop()}
function travel(b,duration) {
  const q={position:{...b.position},velocity:{...b.velocity},spin:{...b.spin}}
  advance(q,dry,duration)
  q.spin.z=Math.fround(q.spin.z)
  return q
}
const point=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const finite=b=>[...motion(b),...Object.values(b.position)].every(Number.isFinite)
const impulses=h=>h.kind==='touch'||h.kind==='strike'
function peak(hits) {
  let best={raw:0,start:null}
  for(let i=0;i<hits.length;i++) {
    let j=i
    while(j<hits.length&&hits[j].time-hits[i].time<.1-1e-12)j++
    if(j-i>best.raw)best={raw:j-i,start:hits[i].time}
  }
  return best
}
function counts(hits) {
  const n=f=>hits.filter(f).length
  return {raw:hits.length,instants:new Set(hits.map(h=>h.time)).size,
    powered:n(h=>h.strike),passive:n(h=>!h.strike),onsets:n(h=>h.episode),
    passiveRepeats100ms:n(h=>!h.strike&&h.repeat),sustained:n(h=>!h.episode),
    sustainedPassive:n(h=>!h.episode&&!h.strike),discarded:n(h=>h.cause==='discarded'),
    induced:n(h=>h.u0>=0&&h.Jn>1e-7)}
}
function nextClosing(incident,cs,c,a,b,u){
  if(cs.length!==2)return
  const other=cs.find(x=>x.index!==c.index)
  const q=structuredClone(incident),{mu,e}=material(other.strike)
  if(!impact(q,other.foot,other.normal,e,mu))return
  for(const x of [q.velocity,q.spin])for(const k of ['x','y','z'])x[k]=Math.fround(x[k])
  const gap=t=>distance(travel(q,(t-u)*DT).position,point(a,b,t))-D
  let first=null
  for(let i=0;i<=64;i++) {
    const t=u+(1-u)*i/64
    if(gap(t)>0)continue
    let lo=Math.max(u,t-(1-u)/64),hi=t
    for(let j=0;j<35;j++){const mid=(lo+hi)/2;if(gap(mid)<=0)hi=mid;else lo=mid}
    first=(hi-u)*DT;break
  }
  return {freeVelocity:q.velocity,first,remaining:(1-u)*DT}
}
export function trace(cut=0,{tape=new Map(),inspect,subdivisions=32}={}) {
  const groups=[],states=new Map(),starts={},steps=[],contacts=[],proposals=[]
  let current=-1,players,pending,errors={},playback=0,active=false
  function scan(q,t,footAt,kept=false) {
    for(const [i,state] of states) {
      if(state.kept||t<=state.t+1e-14)continue
      const gap=distance(q.position,footAt(i))-D
      const outside=gap>give+1e-10||q.position.z>H+1e-9
      if(outside) {state.clear=true;state.ever=true}
      if(kept) {
        if(outside)state.kept=true
        else if(!state.reclosed)state.clear=false
      } else if(gap<=1e-6&&q.position.z<=H+1e-9&&state.clear)state.reclosed=true
    }
  }
  let swept,segment
  const trace={
    candidates(cs){swept=new Set(cs.map(c=>c.index))},
    segment(q,lo,hi,start,end) {
      segment={q,lo,hi,start,end}
      if(!active||!states.size||hi<=lo)return
      if(![...states.values()].some(s=>!s.kept))return
      for(let i=1;i<=subdivisions;i++) {
        const u=lo+(hi-lo)*i/subdivisions
        scan(travel(q,(u-lo)*DT),(current+u)*DT,j=>point(start[j],end[j],u))
      }
    },
    keep(k,q,feet) { if(k>=cut)scan(q,(k+1)*DT,i=>feet[i],true) },
    joint(joint,fixed){if(active)pending={joint,fixed}},
    group(u,incident,resolved,start,end,roster,cs) {
      if(!active)return
      const fixed=pending?.fixed??[]
      const result=pending?.joint??{ball:resolved.ball,changes:[{...cs[0],change:sub(resolved.ball.velocity,incident.velocity)}]}
      assert.equal(result.ball,resolved.ball)
      pending=undefined
      const receipt=audit(incident,cs,result,fixed)
      for(const [key,val] of Object.entries(receipt.errors)) errors[key]=Math.max(val,errors[key]??0)
      const t=(current+u)*DT
      const loads=[],unused=[]
      for(const c of cs) {
        const i=c.index,id=roster[i].id
        const h=receipt.loads.find(h=>h.index===i)
        const contact=resolved.impulses.some(x=>x.index===i)
        const gap=distance(incident.position,point(start[i],end[i],u))-D
        const trigger=swept.has(i)
        const event=trigger?crossing(segment,i,travel,D,DT):undefined
        const value={trigger,event,time:t,step:current,tick:Math.floor(current/6),substep:current%6,fraction:u,id,gap,...h}
        if(!contact) {
          assert(length(h.J)<=m*1e-6+1e-14)
          unused.push(value);proposals.push(value);continue
        }
        if(!trigger&&newCaller)assert(gap<=1.0001e-9,'Reaction across a support gap')
        const previous=states.get(i)
        const repeat=!!previous&&t-previous.t<.1-1e-12
        const episode=!previous||!!(previous.kept||previous.reclosed||previous.clear&&gap<=1e-6)
        const cause=!previous?'first':previous.kept?'retained':episode?'continuous':previous.ever?'discarded':'sustained'
        const check=h.u0>=0&&gap>1e-6?nextClosing(incident,cs,c,start[i],end[i],u):undefined
        const load={...value,repeat,episode,cause,check,prior:previous?.t}
        if(previous?.t===t)load.duplicate=true
        loads.push(load);contacts.push(load)
        states.set(i,{t})
      }
      assert.equal(loads.length,resolved.impulses.length)
      const {b,ballK,footK,dK,drive,normalWork,tangentWork}=receipt
      groups.push({step:current,u,t,incident,b:structuredClone(b),loads,unused,frame:receipt.loads.find(h=>h.wall),
        ballK,footK,dK,drive,normalWork,tangentWork})
    },
    run(k,solve,...args) {
      current=k;players=args[1];active=k>=cut
      const start=args.slice(0,8)
      if(k===cut||inspect?.includes(k))starts[k]=sha(start)
      if(!active) {
        if(!tape.has(k))return solve(...args)
        // A recorded PREHISTORY only. Reproduce the prior input under a second
        // approach from saved single-impact data. No other solver is imported.
        const g=tape.get(k),[h]=g.loads
        assert(g.loads.length===1&&k<cut)
        const result=solve(...start)
        assert(result.contacts.length===1&&!result.frameHits&&!result.exit)
        const c=result.contacts[0]
        assert.equal(players[c.index].id,h.id)
        assert.equal(c.kind,h.kind)
        const incident={position:g.position,velocity:g.incoming,spin:g.spinIn}
        const out={position:g.position,velocity:g.outgoing,spin:g.spinOut}
        Object.assign(c,{incident,fraction:g.u,position:{x:g.position.x,y:g.position.y},speed:Math.fround(length(g.outgoing))})
        assert(!args[8](result.contacts,undefined))
        result.ball=travel(out,(1-g.u)*DT)
        playback++
        return result
      }
      const before=contacts.length
      scan(args[0],k*DT,i=>args[3].start[i])
      const solved=solve(...args)
      assert.equal(contacts.length-before,solved.contacts.length)
      assert(finite(solved.ball))
      steps.push({k,hash:sha(solved.ball),n:solved.contacts.length,frame:solved.frameHits?.length??0})
      return solved
    }
  }
  globalThis.compressionTrace=trace
  function summary(){
    const p=peak(contacts),window=contacts.filter(h=>h.time>=p.start-1e-12&&h.time<p.start+.1-1e-12)
    const total=key=>groups.reduce((s,g)=>s+g[key],0)
    const groupLoads=groups.flatMap(g=>g.loads)
    const open=groupLoads.filter(h=>!h.trigger&&h.gap>1.0001e-9)
    const fresh=groupLoads.filter(h=>h.trigger)
    const repeated=fresh.filter(h=>h.prior!==undefined&&h.prior>=h.step*DT-1e-12)
    const support={swept:fresh.length,admitted:groupLoads.length-fresh.length,open:open.length,
      sameStepReturns:repeated.length,sameStepAfterGap:repeated.filter(h=>h.event.initialGap>1e-9).length,
      duplicates:groupLoads.filter(h=>h.duplicate).length,maxOpen:Math.max(0,...open.map(h=>h.gap)),
      maxChordGap:Math.max(0,...fresh.map(h=>h.gap)),maxDepthAtEntry:Math.max(0,...fresh.filter(h=>h.event.initialGap>0).map(h=>-h.gap)),
      noPhysicalRoot:fresh.filter(h=>h.event.unreached).length,
      maxTimeMismatch:Math.max(0,...fresh.map(h=>Math.abs(h.event.dt??0)))}
    return {support,starts,playback,finiteSteps:steps.length,stepHash:sha(steps),groupHash:sha(groups),groups:groups.length,
      all:counts(contacts),peak:{start:p.start,...counts(window)},zeroPassive:proposals.filter(h=>!h.strike&&length(h.J)<=1e-12).length,
      belowEvent:proposals.filter(h=>length(h.J)>1e-12).length,unused:proposals.length,
      joint:groups.filter(g=>g.loads.length+g.unused.length>1||g.frame).length,
      crossings:contacts.filter(h=>h.check).map(h=>({step:h.step,id:h.id,sourceSeparation:h.u0,gap:h.gap,...h.check})),
      postHits:steps.reduce((s,x)=>s+x.frame,0),errors,maxBallGain:Math.max(0,...groups.map(g=>g.ballK)),
      ballK:total('ballK'),footK:total('footK'),dK:total('dK'),drive:total('drive'),
      last:contacts.at(-1)?.time}
  }
  return {trace,steps,groups,contacts,summary}
}
export function isolated(args,k=0,subdivisions=32) {
  const plainInput=structuredClone(args),tapInput=structuredClone(args)
  const control=plain(...plainInput)
  const meter=trace(k,{subdivisions})
  const result=meter.trace.run(k,tapped,...tapInput)
  assert.deepEqual(result,control)
  assert.deepEqual(plainInput[3],tapInput[3])
  return {hash:sha(result),result,spent:[...tapInput[3].spent],summary:meter.summary(),groups:meter.groups}
}
export {D,give,H,peak,impulses,travel}

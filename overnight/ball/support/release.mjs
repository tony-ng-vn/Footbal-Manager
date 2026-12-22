// Extra tests of whether the prior boot actually cleared. Preserve all raw records.
// The engine discards the private recoil path at a substep boundary. A release
// observed only there is not evidence of a physical return from outside.
import {at,DT,vecAt,mag,minus,distance,give,D,H,BR} from './probe.mjs'
export function separationObserver(wrapped,N=64) {
  const states=new Map(),records=[],jumps=[],positions=[]
  let k,roster,lastEnd,clearTime=null
  const sample=(p,bootAt,t,phase)=>{
    const state=[]
    for(const [i,h] of states){
      const foot=bootAt(i)
      const gap=distance(p,foot)-(h.top?BR:D)
      const up=p.z-H
      const outside=gap>(h.top?1e-10:give+1e-10)||up>1e-9
      const clear=gap>1e-6||up>1e-9
      if(phase==='retained'&&lastEnd?.has(i)) {
        const tail=lastEnd.get(i),drift=distance(tail.foot,foot)
        if(drift>1e-9) {
          jumps.push({step:k,id:roster[i].id,previous:h.t,privateGap:tail.gap,retainedGap:gap,
            drift,privateOut:tail.outside,retainedOut:outside,privateVelocity:tail.velocity})
          if(tail.outside&&!outside)h.discarded++
        }
      }
      if(t>h.t+1e-14){
        if(outside){h.free=true;h.any=true;h.firstFree??=t}
        if(clear)h.strict=true
        if(phase==='retained'){
          if(outside){h.retained=true;h.firstRetained??=t}
          else if(h.free&&!h.reclosed)h.free=false
          if(clear)h.strictRetained=true
        } else if(!clear && h.free)h.reclosed=true
        if(phase==='retained'||phase==='instant'){
          h.maxKept=Math.max(h.maxKept,gap)
          h.keptOutside ||= outside
        }
        h.high=Math.max(h.high,gap)
      }
      state.push({i,gap,outside})
    }
    if(phase==='retained'&&state.length){
      positions.push({t,state})
      if(state.every(s=>s.outside))clearTime??=t
    }
    return state
  }
  const observe=(step,args)=>{
    k=step;roster=args[1];lastEnd=null
    const inner=wrapped(step,args)
    sample(args[0].position,i=>args[3].start[i],k*DT,'start')
    return {
      ...inner,
      segment(q,lo,hi,ending,start,end,path=at){
        inner.segment(q,lo,hi,ending,start,end,path)
        if(!states.size||hi<=lo)return
        const point=(t,i)=>vecAt(start[i],end[i],t)
        for(let j=1;j<=N;j++) {
          const t=lo+(hi-lo)*j/N
          const p=path(q,(t-lo)*DT).position
          const current=sample(p,i=>point(t,i),(k+t)*DT,j===N&&hi<1?'instant':'free')
          if(j===N&&hi===1)lastEnd=new Map(current.map(s=>[s.i,{...s,foot:point(1,s.i),
            velocity:{x:(end[s.i].x-start[s.i].x)/DT,y:(end[s.i].y-start[s.i].y)/DT}}]))
        }
      },
      impulse(u,q,out,impulses,start,end,players,cs) {
        inner.impulse(u,q,out,impulses,start,end,players,cs)
        const time=(k+u)*DT
        for(const c of impulses){
          const i=c.index,h=states.get(i)
          const contactGap=distance(q.position,vecAt(start[i],end[i],u))-(c.normal.z?BR:D)
          const reentered=!!h&&(h.retained||h.reclosed||h.free&&contactGap<=1e-6)
          const cause=!h?'first':h.retained?'retained':reentered?'continuous':h.any?'discarded':'sustained'
          records.push({step:k,fraction:u,time,id:players[i].id,contactGap,cause,episode:!h||reentered,
            retained:!h||h.keptOutside,strict:!h||h.strictRetained,history:h})
          states.set(i,{t:time,top:c.normal.z>0,free:false,reclosed:false,retained:false,keptOutside:false,
            strict:false,strictRetained:false,any:false,discarded:0,high:-Infinity,maxKept:-Infinity})
        }
      },
      retained(q,feet,ankles) {
        inner.retained(q,feet,ankles)
        sample(q.position,i=>feet[i],(k+1)*DT,'retained')
      }
    }
  }
  function count(rows) {
    return {raw:rows.length,instants:new Set(rows.map(r=>r.time)).size,distinct:rows.filter(r=>r.episode).length,
      byCause:Object.fromEntries(['first','retained','continuous','discarded','sustained'].map(c=>[c,rows.filter(r=>r.cause===c).length])),
      retainedOrImpact:rows.filter(r=>r.retained).length,strictRetained:rows.filter(r=>r.strict).length}
  }
  const summary=peak=>({all:count(records),window:count(records.filter(r=>r.time>=peak.start-1e-12&&r.time<peak.start+.1-1e-12)),
    recoilResets:jumps.filter(j=>j.privateOut&&!j.retainedOut).length,maxJump:Math.max(0,...jumps.map(j=>j.drift)),clearTime,
    continuousClear:positions.find((p,i)=>positions.slice(i).every(x=>x.state.every(s=>s.outside)))?.t})
  return {observe,records,jumps,summary}
}

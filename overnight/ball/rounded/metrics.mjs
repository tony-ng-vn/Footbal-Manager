// Derived diagnostics only. The live engine receives no audit values.
import assert from 'node:assert/strict'
import {url,at,v,scale,minus,mag,dot,distance,vecAt,DT,MASS,RADIUS,energy,spinE,D,BR,H,give,peakCount} from './probe.mjs'
const {impact}=await import(url('src/physics/strike.ts'))
const {passive}=await import(url('src/small-match/rules/compression.ts'))
const sum=(xs,f)=>xs.reduce((a,b)=>a+f(b),0)
const largest=(xs,f)=>Math.max(0,...xs.map(f))
const plus=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z)
const cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
const speed=(a,b)=>scale(minus(b,a),1/DT)
const tol=1e-6
// Re-solve the opposing boot alone, without modifying either live sweep. Did the
// ball reach the separated support before the end of this interval? No post here.
function pressure(incident,c,others,a,b,u) {
  if(others.length!==1||c.normal.z) return
  const q=structuredClone(incident),{foot,normal,strike}=others[0]
  if(!impact(q,foot,normal,strike?.65:passive.rebound,strike?.45:passive.friction))return
  for(const vec of [q.velocity,q.spin])for(const key of ['x','y','z'])vec[key]=Math.fround(vec[key])
  const gap=t=>distance(at(q,(t-u)*DT).position,vecAt(a,b,t))-D
  const closing=dot(minus(c.foot,q.velocity),c.normal)
  let first,smallest=Infinity
  for(let k=0;k<=64;k++) {
    const time=u+(1-u)*k/64,d=gap(time)
    smallest=Math.min(smallest,d)
    if(d<=0&&first===undefined) {
      let lo=Math.max(u,time-(1-u)/64),hi=time
      for(let j=0;j<34;j++){const mid=(lo+hi)/2;if(gap(mid)<=0)hi=mid;else lo=mid}
      first=(hi-u)*DT
    }
  }
  return {closing,remaining:(1-u)*DT,firstSec:first??null,minGap:smallest,endGap:gap(1)}
}
export function meter(subdivisions=64) {
  const groups=[],hits=[],steps=[],history=new Map(),supports=[],releases=[],samples=[]
  let previousProposals,check=0,segmentCount=0,sampleCount=0,step,args,traceContacts=0,frames=0,zeroConstraints=0
  let endpointError=0,retainedGap=0,spinComp=0,frameCheck=0,releasedAt=null,firstAt=null,ordered=0
  const trajectory=(p,feet,time,phase)=>{
    let all=true
    for(const [i,h] of history) {
      const d=distance(p,feet(i))-D
      const z=p.z-H
      const gap=h.top?Math.max(d+D-BR,z):Math.max(d,z)
      const strict=gap>tol
      const outside=(h.top ? (d+D>BR+1e-10 || z>1e-9) : (d>give+1e-10 || z>1e-9))
      if(!h.released&&!outside)all=false
      if((time>h.at+1e-14||phase==='retained')&&!h.released){
        h.maxGap=Math.max(h.maxGap,gap)
        h.strict ||= strict
        if(outside){
          h.released=true
          releases.push({id:h.id,previous:h.at,at:time,phase,gap})
        }
      }
    }
    if(history.size&&all&&releasedAt===null)releasedAt=time
  }
  const observe=(k,values)=>{
    step=k;args=values
    if(history.size)trajectory(args[0].position,i=>args[3].start[i],step*DT,'start')
    const begin=hits.length
    return {
      segment(ball,lo,hi,last,start,end,path=at) {
        segmentCount++
        if(path!==at&&hi>lo&&Math.abs(ball.position.z-H)<1e-9){
          const free=at(ball,(hi-lo)*DT),q=path(ball,(hi-lo)*DT)
          if(q.velocity.z-free.velocity.z>1e-9)supports.push({step,u:lo,end:hi,freeVz:free.velocity.z,actualVz:q.velocity.z,verticalNs:MASS*(q.velocity.z-free.velocity.z),changeK:energy(q)-energy(free)})
        }
        if(history.size&&hi>lo)for(let j=1;j<=subdivisions;j++){
          const t=lo+(hi-lo)*j/subdivisions
          const p=path(ball,(t-lo)*DT).position
          trajectory(p,i=>vecAt(start[i],end[i],t),(step+t)*DT,'recoil')
          sampleCount++
          if(j===subdivisions)endpointError=Math.max(endpointError,mag(minus(p,last.position)))
        }
      },
      proposals(changes,fixed) {previousProposals={changes,fixed}},
      support(index,u,ball,free) {
        supports.push({step,u,index,startZ:ball.position.z,startVz:ball.velocity.z,freeZ:free.position.z,
          freeVz:free.velocity.z,verticalNs:-MASS*free.velocity.z,changeK:-MASS*free.velocity.z**2/2})
      },
      impulse(u,incident,out,impulses,start,end,players,constraints) {
        const t=(step+u)*DT
        firstAt??=t
        const group=groups.length,prior=previousProposals
        const calculated=prior?.changes.map(c=>({index:c.index,dv:c.change,committed:impulses.some(p=>p.index===c.index)}))??[]
        const omissions=calculated.filter(c=>!c.committed)
        zeroConstraints+=omissions.length
        previousProposals=undefined
        const loads=[]
        let J=v(),torque=v()
        for (const c of impulses) {
          const {index:i,normal:n,foot,strike,change}=c
          const current=players[i].id
          const chassis=speed(start[i],end[i])
          const center=vecAt(start[i],end[i],u)
          const d=distance(incident.position,center)
          const gap=n.z?Math.max(d-BR,incident.position.z-H):d-D
          const closing=dot(minus(foot,incident.velocity),n)
          const swept=dot(minus(chassis,incident.velocity),n)
          const delta=change.z===undefined?minus(out.velocity,incident.velocity):change
          const j=scale(delta,MASS),jn=dot(j,n)
          J=plus(J,j);torque=plus(torque,cross(scale(n,-RADIUS),j))
          const old=history.get(i)
          const fresh=!old||old.released
          const strict=fresh||old.strict
          const later=old?.at===t
          const qualified=old&&old.step===step&&gap<=give+1e-10
          const otherClose=dot(minus(foot,minus(out.velocity,delta)),n)
          const mirror=prior&&!prior.fixed.length&&gap>tol?pressure(incident,c,constraints.filter(o=>o.index!==i),start[i],end[i],u):undefined
          const h={time:t,tick:Math.floor(step/6),substep:step%6,step,u,group,id:current,index:i,kind:strike?'strike':'touch',
            action:args[2][i].action,requested:args[2][i].swing,prepared:end[i].swing,plant:end[i].plant,
            sameInstant:!!later,episode:fresh,strictEpisode:strict,prior:old?.at,peakGapSince:old&&Number.isFinite(old.maxGap)?old.maxGap:undefined,
            gap,normal:n,foot,travel:chassis,closing,swept,afterOtherImpulses:otherClose,relativeAfter:dot(minus(out.velocity,foot),n),
            mismatch:closing-swept,mismatchVector:mag(minus(foot,chassis)),J:j,Jn:jn,magnitude:mag(j),
            driveWork:dot(j,foot),travelWork:dot(j,chassis),freeFootWork:dot(j,foot)-dot(j,j)/(2*2.5),
            proximityOnly:jn<=0,loadedClearance:Boolean(gap>tol&&qualified),
            freshGap:gap>tol&&!qualified,nonClosingSingle:constraints.length===1&&closing<tol-1e-10,
            noCompression:closing<=0&&otherClose<=0,otherAlone:mirror}
          assert(jn>0,'An impulse must compress')
          if(strike&&args[3].spent.has(i))h.reusedPower=true
          loads.push(h);hits.push(h)
          history.set(i,{id:current,at:t,step,released:false,maxGap:-Infinity,strict:false,top:n.z>0})
        }
        const dK=energy(out)-energy(incident),dSpin=spinE(out)-spinE(incident)
        const W=sum(loads,h=>h.driveWork),Wf=sum(loads,h=>h.freeFootWork)
        const error=mag(minus(J,scale(minus(out.velocity,incident.velocity),MASS)))
        const spinError=mag(minus(torque,scale(minus(out.spin,incident.spin),2/3*MASS*RADIUS**2)))
        const wall=!!prior?.fixed.length
        if(!wall){check=Math.max(check,error);spinComp=Math.max(spinComp,spinError)}
        else frameCheck=Math.max(frameCheck,error)
        groups.push({time:t,step,u,position:incident.position,incoming:incident.velocity,outgoing:out.velocity,
          spinIn:incident.spin,spinOut:out.spin,inSpeed:mag(incident.velocity),outSpeed:mag(out.velocity),spinSpeed:mag(out.spin),
          netJ:J,dK,dSpin,W,Wf,balance:dK-W,freeFootBalance:dK-Wf,momentumError:error,angularError:spinError,wall,
          aboveHeight:incident.position.z>H+1e-9,loads,omissions,fixed:prior?.fixed})
      },
      finish(result) {
        assert.equal(hits.length-begin,result.contacts.length)
        traceContacts+=result.contacts.length
        frames+=result.frameHits?.length??0
      },
      retained(ball,end,ankles) {
        const t=(step+1)*DT
        trajectory(ball.position,i=>end[i],t,'retained')
        const near=end.map((b,i)=>[args[1][i].id,distance(b,ball.position)-D]).filter(([,d])=>d<.04&&ball.position.z<=H)
        const pressed=near.filter(([,d])=>d<=give+1e-10).length
        steps.push({step,t,ball,near,pressed,ankles:[...ankles],hits:hits.length-begin})
      }
    }
  }
  const summary=()=>{
    let slow=0,longest=0,duel=0,maxDuel=0
    for(const s of steps){
      slow=s.pressed&&mag(s.ball.velocity)<.05?slow+1:0;longest=Math.max(longest,slow)
      duel=s.pressed>1?duel+1:0;maxDuel=Math.max(maxDuel,duel)
    }
    return {
      impulses:hits.length,rawChecked:traceContacts,groups:groups.length,episodes:hits.filter(h=>h.episode).length,
      strictEpisodes:hits.filter(h=>h.strictEpisode).length,episodeStarts:hits.filter(h=>h.episode).map(h=>[h.id,h.time]),
      strikes:hits.filter(h=>h.kind==='strike').length,duplicates:hits.filter(h=>h.sameInstant).length,peak:peakCount(hits),
      totalNs:sum(hits,h=>h.magnitude),netNs:hits.reduce((q,h)=>plus(q,h.J),v()),
      W:sum(groups,g=>g.W),travelW:sum(hits,h=>h.travelWork),dK:sum(groups,g=>g.dK),dSpin:sum(groups,g=>g.dSpin),maxBalance:largest(groups,g=>g.balance),
      maxFreeBalance:largest(groups,g=>g.freeFootBalance),excess:groups.filter(g=>g.balance>1e-5).length,
      peakSpeed:largest(groups,g=>g.outSpeed),peakSpin:largest(groups,g=>g.spinSpeed),
      spinReversals:groups.filter(g=>dot(g.spinIn,g.spinOut)<-1e-8).length,zReversals:groups.filter(g=>g.spinIn.z*g.spinOut.z<-1e-8).length,
      rebound:hits.filter(h=>h.closing>tol&&h.relativeAfter>tol).length,weak:hits.filter(h=>h.closing>0&&h.closing<=give/DT).length,
      notClosing:hits.filter(h=>h.closing<=0).length,noCompression:hits.filter(h=>h.noCompression).length,
      freshGap:hits.filter(h=>h.freshGap).length,clearance:hits.filter(h=>h.loadedClearance).length,maxGap:largest(hits,h=>h.gap),
      falseSingle:hits.filter(h=>h.nonClosingSingle).length,reused:hits.filter(h=>h.reusedPower).length,
      peakMismatch:largest(hits,h=>Math.abs(h.mismatch)),passiveMismatch:largest(hits.filter(h=>h.kind==='touch'),h=>Math.abs(h.mismatch)),
      frames,above:groups.filter(g=>g.aboveHeight).length,uncommitted:zeroConstraints,settles:supports.length,
      first:firstAt,last:hits.at(-1)?.time,release:releasedAt,timeToFirstClear:releasedAt===null?null:releasedAt-firstAt,
      lastRelease:releases.at(-1)?.at,maxSlowMs:longest*DT*1000,maxDuelMs:maxDuel*DT*1000,
      maxImpulseError:check,maxAngularError:spinComp,maxWallDifference:frameCheck,subdivisions,segmentCount,sampleCount,endpointError,
      end:steps.at(-1)?.ball,endNear:steps.at(-1)?.near,
    }
  }
  return {groups,hits,steps,releases,supports,observe,summary}
}

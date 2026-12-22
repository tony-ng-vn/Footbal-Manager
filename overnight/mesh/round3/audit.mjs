import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { bodyRadius } from '../../../src/small-match/model.ts'
import { chord } from '../later/limits.mjs'
import { time, tie, support } from '../later/markers.mjs'
import { bodies } from '../later/bodies.mjs'
import { reactive } from '../later/branch.mjs'
import { hash } from '../transfer/observe.mjs'
import { sampler } from './skin.mjs'
import { scale, pairBox, gap, firstRisk } from './cover.mjs'

// This observer consumes only the two achieved endpoints and the portion
// of the interval ending at or before the first ball-material obstruction.
export async function inspect(x,{parts=1,pad=0,native=false,verify=false,refineBall=false}={}) {
  assert(Number.isInteger(parts) && parts>=1 && parts<=16 && pad>=0 && pad<1)
  const ids=x.ids
  assert(ids.length===22 && new Set(ids).size===22)
  const skin=sampler({native,verify})
  const timeline=[],pairs=[],exceptions=[]
  const digest=createHash('sha256')
  let k0=x.launchK+x.launchF,previous,risk,leastRoot,firstBand,bridges=0
  const counts={box:0,subdivision:0,unresolved:0}
  for(let i=0;i<ids.length;i++) for(let j=0;j<i;j++)
    pairs.push({i,j,ids:[ids[i],ids[j]],segments:0,boxes:0})
  assert.equal(pairs.length,231)
  function sweep(l,r,k,lo,hi,join=false) {
    const boxes=l.map((a,i)=>pairBox(a,r[i]))
    const risks=[]
    const row={k,lo,hi,join,pairs:0,wide:0,uncertain:0}
    for(const pair of pairs) {
      const {i,j,ids}=pair
      row.pairs++
      pair.segments++
      const a=l[i],b=r[i],c=l[j],d=r[j]
      const root=chord(a,b,c,d,2*bodyRadius-1e-7)
      if(!leastRoot || root.min<leastRoot.excess)
        leastRoot={k,lo,hi,ids,join,at:lo+root.at*(hi-lo),excess:root.min}
      const save=(u,v,why,detail)=>risks.push({ids,k,lo,hi,join,why,
        lower:lo+u*(hi-lo),upper:lo+v*(hi-lo),from:(k+lo+u*(hi-lo))/120,
        to:(k+lo+v*(hi-lo))/120,detail})
      if(root.min<0) {
        const f=root.start<=0?0:root.enter
        save(f??0,f??1,'root',root)
      }
      const g=gap(boxes[i],boxes[j])
      if(g>2*(1+Math.ceil(pad*scale))) {
        pair.boxes++
        counts.box++
        continue
      }
      row.wide++
      const stats={}
      const unresolved=firstRisk(skin.index,a,b,c,d,pad,stats)
      if(unresolved) {
        row.uncertain++
        counts.unresolved++
        save(unresolved.lo,unresolved.hi,unresolved.reason,unresolved.witness)
      } else counts.subdivision++
      firstBand??={k,lo,hi,ids,g,stats,unresolved}
    }
    assert.equal(row.pairs,231)
    if(!risk && risks.length) {
      risks.sort((p,q)=>p.from-q.from)
      risk=risks[0]
      exceptions.push(...risks.filter(v=>v.from<=risk.to+tie))
    }
    timeline.push([k,lo,hi,Number(join),row.pairs,row.wide,row.uncertain])
  }
  function watch(s,a,b,after,f) {
    assert(s.k+s.lo===k0 && f>=s.lo && f<=s.hi && a.length===22 && b.length===22)
    k0=s.k+f
    // Later observations can change gaze at a decision boundary.
    // Test both one-sided poses and an extra zero-clock linear bridge.
    function sample(t) {
      const state=a.map((p,i)=>skin.pose(p,b[i],t))
      for(const {v} of state) digest.update(v)
      return state
    }
    let lo=s.lo,l=sample(lo)
    if(previous) {
      sweep(previous,l,s.k,lo,lo,true)
      bridges++
    }
    for(let j=1;j<=parts;j++) {
      const hi=j===parts?f:s.lo+(f-s.lo)*j/parts
      const r=sample(hi)
      sweep(l,r,s.k,lo,hi)
      l=r;lo=hi
    }
    previous=l
  }
  const options=refineBall?{pad:2,depth:23,divisions:4,radius:Infinity}:{}
  const {measurement:r,audit}=await reactive(x,bodies(x,{...options,fixedActors:true},watch))
  assert.equal(k0/120,r.end.at)
  assert.equal(bridges,r.intervals-1)
  assert.equal(timeline.length,parts*r.intervals+bridges)
  assert(pairs.every(v=>v.segments===timeline.length))
  const total=timeline.length*231
  assert.equal(counts.box+counts.subdivision+counts.unresolved,total)
  const h=r.first
  return {seed:x.seed,variant:x.variant,passer:x.passer,named:x.named,stock:x.actor,
    release:x.release,old:x.old,hash:hash(x),input:{parts,pad,native,verify,refineBall},
    broad:r.pair??null,conditional:{outcome:r.outcome,deltaMs:r.deltaMs,end:r.end,first:h,
      support:h?.at?.first?.support,intervals:r.intervals,work:r.work},audit,
    strict:risk?{outcome:'unresolved',time:risk.from,risk,concurrent:exceptions}:
      {outcome:r.outcome,time:r.end.at,first:h?.player,side:h?.side,swatches:h?.swatches},
    coverage:{ids,vertices:skin.count,faces:skin.index.length/3,scale,segments:timeline.length,
      bridges,total,counts,leastRoot,firstBand,poses:skin.stats,vertexHash:digest.digest('hex'),
      coverageHash:hash(pairs),near:pairs.filter(p=>p.boxes<p.segments),timeline}}
}

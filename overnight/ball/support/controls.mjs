import assert from 'node:assert/strict'
import {load,traceTo,save,digest,mag,minus,dot,v,D,H,BR,DT,MASS,at,url,energy,distance} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
const [, , label,...names]=process.argv
const api=await load(names)
const ball=(x=0,y=0,z=0,vx=0,vy=0,vz=0,wx=0,wy=0,wz=0)=>({position:v(x,y,z),velocity:v(vx,vy,vz),spin:v(wx,wy,wz)})
const foot=(x=0,y=0,vx=0,vy=0,swing=0,facing=0,id='one')=>({id,x,y,vx,vy,swing,facing})
const pad=f=>({x:f.x,y:f.y,swing:f.swing,phase:0,plant:-1})
const flip=(p,sign)=>v(sign*p.x,sign*p.y,p.z)
const transform=(b,s)=>({position:flip(b.position,s),velocity:flip(b.velocity,s),spin:flip(b.spin,s)})
const rotated=(f,s)=>({...f,x:s*f.x,y:s*f.y,vx:s*f.vx,vy:s*f.vy,facing:f.facing+(s<0?Math.PI:0)})
const small=1e-8
function trials(){
  const rest=foot()
  const drops=[0,.08,.101,.211].flatMap(x=>[-1,-3].map(dz=>['drop'+x+'v'+dz,ball(x,0,.124,0,0,dz),[rest],24]))
  const press=foot(-.216,0,3,0,0,0,'left'),wall=foot(D,0,0,0,0,Math.PI,'right')
  return [
    ['rest',ball(D),[rest],12],['heldUp',ball(.04,0,H),[rest],12],['rise',ball(0,0,H,0,0,1),[rest]],
    ['slidingOut',ball(D,0,0,1),[rest]],['outAtHeight',ball(D,0,H,1,0,-1),[rest]],
    ['above',ball(.04,.205,H+.001,-10,0,-.045),[rest]],['highDown',ball(0,0,H+.001,0,0,-.045),[rest]],
    ['tangent',ball(D,0,0,0,1),[rest]],['throughTangent',ball(.06,D,.119,-10,0,-1),[rest]],
    ['tangentLowLater',ball(.06,D,.124,-10,0,-1),[rest]],['closeMiss',ball(.06,.211,.124,-10,0,-1),[rest]],
    ['justInside',ball(.06,.20999,.119,-10,0,-1),[rest]],['spinIn',ball(.06,.20997,.118,-10,0,-1,0,0,-35),[rest]],
    ['spinOut',ball(.06,.20998,.118,-10,0,-1,0,0,-35),[rest]],['descend',ball(.06,.205,.124,-10,0,-1),[rest]],
    ['descendShift',at(ball(.06,.205,.124,-10,0,-1),.004),[rest]],['laterallyOut',ball(.06,.205,.127,-10,0,-1),[rest]],
    ['sideOut',ball(.18,0,.124,2,0,-1),[rest]],['driftDown',ball(.08,0,.124,-1,0,-1),[rest]],
    ['windUp',ball(.22,0,0,1),[foot(0,0,4,0,.5)]],['windOff',ball(.22,0,0,1),[foot(0,0,4)]],
    ['staticKick',ball(D),[foot(0,0,0,0,.5)],12],['kickMiss',ball(D+.001),[foot(0,0,0,0,12)]],
    ['weakIncoming',ball(.22,0,0,-4),[foot(0,0,4,0,.5)]],['weakOff',ball(.22,0,0,-4),[foot(0,0,4)]],
    ['supportNeutral',ball(),[foot(-D,0,0,0,0,0,'left'),wall],12],
    ['supportLoaded',ball(),[press,wall]],['supportFar',ball(),[press,{...wall,x:D+.03}]],
    ['supportSeparating',ball(),[press,{...wall,vx:5}]],['supportClear1mm',ball(),[press,{...wall,x:D+.001}]],
    ['againstPost',ball(15.8399,2.05,0,2.5),[.7,-.7].map((a,i)=>{
      const d=.216,sp=i?.75:3
      return foot(15.8399-d*Math.cos(a),2.05-d*Math.sin(a),sp*Math.cos(a),sp*Math.sin(a),0,a,'p'+i)
    })],
    ['underPressure',ball(0,0,0,0,0,0,0,0,8),[press,{...wall,x:.216,vx:-3}],24,true],
    ['softWall',ball(0,0,0,.08,0,0,0,0,4),[foot(-D,0,.10,0,0,0,'left'),wall],24,true],
    ['offPressure',ball(0,.025,0,.1,-.15,0,0,0,8),[press,{...wall,x:.216,vx:-3}],24,true],
    ['topRelease',ball(.08,0,H),[rest],24,true],...drops
  ]
}
function exercise(info,input,s=1,reverse=false,N=64) {
  const [name,initial,fs,count=1,release=false]=input
  const boots=fs.map(f=>rotated(f,s))
  if(reverse)boots.reverse()
  let q=transform(initial,s),before=boots.map(pad)
  const spent=new Set(),ankles=new Map(),m=meter(N),paths=separationObserver(m.observe,N)
  let finalWithout,first,frameAfter,firstAfter,lowest=Infinity,maxSlip=0,maxDepth=0,closest=Infinity
  for(let step=0;step<count;step++){
    const moving=release&&step>=count/2
    const end=boots.map(f=>{
      const vel=moving?(name==='topRelease'?-4*s:Math.sign(f.x||s)*4):f.vx
      f.x+=vel*DT;f.y+=f.vy*DT
      return pad(f)
    })
    const ps=boots.map((f,i)=>({x:f.x-.4*Math.cos(f.facing),y:f.y-.4*Math.sin(f.facing),vx:f.vx,vy:f.vy,facing:f.facing,
      team:i,number:7,id:f.id,keeper:false}))
    const intents=ps.map((p,i)=>({action:boots[i].swing?'pass':'hold',target:p,facing:p.facing,swing:boots[i].swing,reason:'control'}))
    if(ankles.size)info.recover(ankles,end,q,before)
    const args=[q,ps,intents,{start:before,end,spent,ankles},0]
    const observer=paths.observe(step,args)
    traceTo(observer)
    const res=info.solve(...args)
    observer.finish(res)
    traceTo()
    if(step===0){first=transform(res.ball,s);finalWithout=transform(at(q,DT),s)}
    if(step===count/2&&release)firstAfter=transform(res.ball,s)
    q=res.ball
    info.yieldToBall(ankles,end,q)
    observer.retained(q,end,ankles)
    lowest=Math.min(lowest,q.position.z)
    for(const [i,b] of end.entries()) {
      maxSlip=Math.max(maxSlip,distance(b,boots[i]))
      if(q.position.z<H-1e-9)maxDepth=Math.max(maxDepth,D-distance(b,q.position))
      closest=Math.min(closest,distance(b,q.position)-D)
    }
    before=end
  }
  const stats=m.summary()
  const end=transform(q,s)
  const state=JSON.stringify([m.hits.map(h=>[h.id,h.kind,h.u]),first,end,spent.size])
  const row={name,first,end,firstAfter,sameAsFree:digest(finalWithout)===digest(first),spent:spent.size,lowest,maxSlip,maxDepth,closest,
    stats,episodes:paths.summary(stats.peak),groups:m.groups,supports:m.supports,records:paths.records,steps:m.steps,jumps:paths.jumps}
  return {state,row}
}
const data=[]
for(const model of names){
  const rows=[],differences=[]
  for(const t of trials()){
    const {state,row}=exercise(api.info[model],t)
    for(const s of [1,-1])for(const rev of (t[2].length>1?[false,true]:[false])){
      if(s===1&&!rev)continue
      const alt=exercise(api.info[model],t,s,rev)
      if(state!==alt.state)differences.push({case:t[0],s,rev,maxEndV:mag(minus(row.end.velocity,alt.row.end.velocity)),maxEndP:mag(minus(row.end.position,alt.row.end.position)),spin:mag(minus(row.end.spin,alt.row.end.spin)),raw:[row.stats.impulses,alt.row.stats.impulses]})
    }
    rows.push(row)
  }
  const summary=rows.map(r=>{
    const q=r.stats
    return {name:r.name,k:q.impulses,g:q.groups,d:r.episodes.all.distinct,strikes:q.strikes,spent:r.spent,first:q.first,firstV:r.first.velocity,
      equalFree:r.sameAsFree,release:r.episodes.continuousClear,settles:q.settles,msSlow:q.maxSlowMs,energy:q.dK,work:q.W,maxResid:q.maxBalance,
      maxGap:q.maxGap,high:q.above,gaps:q.freshGap,noCompression:q.noCompression,clear:q.clearance,speed:q.peakSpeed,spin:q.peakSpin,frame:q.frames,
      normalGap:q.peakMismatch,maxSlip:r.maxSlip,maxDepth:r.maxDepth,end:r.end}
  })
  save(label+'-controls-'+model+'.json',{rows,differences})
  data.push({model,summary,differences})
  console.log(model,'raw',summary.map(r=>r.k).join(' '),'difference',differences.length,'early',summary.filter(r=>r.gaps).map(r=>r.name),'residual',summary.filter(r=>r.maxResid>1e-5).map(r=>r.name))
}
save(label+'-controls.json',data)

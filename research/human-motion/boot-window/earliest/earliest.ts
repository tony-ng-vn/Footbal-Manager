import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initialWorld,step} from '../../../../src/body/controller.ts'
import {parseMovements} from '../../../../src/body/movement.ts'
import {advance} from '../../../../src/physics/motion.ts'
import {DT,RADIUS,type Ball} from '../../../../src/physics/types.ts'

const m=parseMovements(readFileSync('public/motion/actions.bin').buffer)
assert.equal(m.tracks.Kick.hz,120)
const env={surface:'dry' as const,wind:{x:0,y:0,z:0}}
const center=65.78217580864374
const input=(i:number,n:number,q:number)=>i<Math.abs(n)?
  {direction:{x:Math.sign(n),y:0},strafe:true,speed:2}:{kick:i===q}

function envelope(n:number){
  const w=initialWorld(m),p=w.player,points=[]
  w.ball.position.y=8
  let start=-1
  for(let i=0;i<150;i++){
    const old=p.boots[1]
    step(w,input(i,n,Math.abs(n)),m)
    if(start<0 && p.kick>=0) start=i
    const phase=i+1-start
    if(start<0 || Math.abs(phase-center)>8) continue
    for(const k of ['toe','heel'] as const){
      const v=p.boots[1][k]
      if(v.y-old[k].y>3*DT && Math.abs(v.z-RADIUS)<.11)
        points.push({phase,x:v.x,y:v.y+Math.sqrt(.165**2-(v.z-RADIUS)**2)})
    }
  }
  assert(!w.touch && points.length)
  return {n,start,points}
}
const library=[0,12,-12,16,-16,20,-20].map(envelope)
function roll(x:number,y:number,vx:number,vy:number){
  return {position:{x,y,z:0},velocity:{x:vx,y:vy,z:0},spin:{x:-vy/RADIUS,y:vx/RADIUS,z:0}}
}
function choose(x:number,y:number,vx:number,vy:number,move:boolean){
  const f=roll(x,y,vx,vy)
  const path=Array.from({length:175},()=>{
    const point={...f.position,s:Math.hypot(f.velocity.x,f.velocity.y)}
    advance(f,env)
    return point
  })
  let best=Infinity,plan=[0,0]
  for(const g of library){
    if(g.n && !move) continue
    for(let start=g.start;start<=96;start++) for(const p of g.points){
      const t=start+p.phase,b=path[t]
      if(t<best && b.s>=.5 && Math.abs(b.x-p.x)<=.09 && Math.abs(b.y-p.y)<=.04){
        best=t
        plan=[g.n,start]
      }
    }
  }
  return plan
}
function run(b:Ball,j:number,n:number,q:number){
  const w=initialWorld(m),p=w.player
  w.ball=structuredClone(b)
  let start=-1,ready=0,breaks=0,drift=0,anchor=p.boots[0]
  let hit=null
  for(let i=0;i<300;i++){
    if(j && i===54){assert(!w.touch);w.ball.velocity.x+=j}
    const old=p.boots,pre=structuredClone(w.ball)
    step(w,hit?{}:input(i,n,q),m)
    if(start<0 && p.kick>=0) start=i
    if(start>=0 && !ready && p.kick<0 && p.speed<.03 && p.weights.Idle>.975) ready=i+1
    const l=p.boots[0]
    if(old[0].plant && !l.plant) breaks++
    if(l.plant){
      if(!old[0].plant) anchor=l
      for(const k of ['toe','heel'] as const)
        drift=Math.max(drift,1000*Math.hypot(l[k].x-anchor[k].x,l[k].y-anchor[k].y))
    }
    if(hit) continue
    const free=structuredClone(pre)
    advance(free,env)
    if(!w.touch){assert.deepEqual(w.ball,free);continue}
    const {tick,side,position}=w.touch,t=tick-i,a=side==='Right'?1:0
    const gap=(k:'toe'|'heel')=>{
      const u=old[a][k],v=p.boots[a][k]
      const d=(h:'x'|'y'|'z')=>pre.position[h]-u[h]+t*(free.position[h]-pre.position[h]-v[h]+u[h])
      return Math.hypot(d('x'),d('y'),d('z')+RADIUS)-RADIUS-.055
    }
    const part=gap('toe')<gap('heel')?'toe':'heel'
    assert(Math.abs(gap(part))<1e-8)
    advance(pre,env,t*DT)
    assert(Math.hypot(position.x-pre.position.x,position.y-pre.position.y)<1e-8)
    const speed=Math.hypot(pre.velocity.x,pre.velocity.y),post=structuredClone(w.ball)
    const phase=start<0?-1:tick-start,dy=post.velocity.y-free.velocity.y
    const flags=[!a,phase<center-8,phase>center+8,dy<3,post.velocity.y<Math.abs(post.velocity.x)]
    const ok=!flags.some(Boolean),rolling=ok && speed>=.5
    hit={tick,side,part,phase,speed,pre,free,post,dy,flags,ok,rolling,plant:!!l.plant}
  }
  assert(ready)
  return {n,q,start,ready,breaks,drift,hit}
}

// Exhaust all stationary delays allowing full recovery by tick 300.
function audit(b:Ball){
  let touches=0,right=0,window=0
  for(let q=0;q<=155;q++){
    const w=initialWorld(m)
    w.ball=structuredClone(b)
    for(let i=0;i<300 && !w.touch;i++) step(w,{kick:i===q},m)
    if(w.touch){
      touches++
      if(w.touch.side==='Right'){
        right++
        if(Math.abs(w.touch.tick-q-center)<=8) window++
      }
    }
  }
  return [touches,right,window]
}
const both=(t:number,v:number,y=0)=>[[t,v,y],[t,-v,y]]
const lane=(t:number,s:number)=>[[t,0,-s,-.30],[t,0,-s,.32]]
const sets={
  validation:[...both(63,2.1),...both(93,2.1),...both(87,1.8,-.7),...lane(116,1.65)],
  fresh:[...both(68,2.3),...both(101,2.3),...both(79,1.9,.38),...both(109,2,-.6),
    ...lane(112,1.62),...lane(126,1.74)],
  far:[[68,2.3,0,0,2],[68,-2.3,0,0,2]],
  surprise:[[68,2.3,0,0,0,7],[68,-2.3,0,0,0,-7]]
}
function pair([t,v,y,x=0,h=0,j=0]:number[]){
  const d=roll(0,0,v,y)
  for(let i=0;i<t;i++) advance(d,env)
  const b=roll(-.25+x-d.position.x,.46+h-d.position.y,v,y)
  const predict=(move:boolean)=>choose(b.position.x,b.position.y,v,y,move)
  const plans=[[0,0],predict(false),predict(true)]
  return {b,plans,arms:plans.map(([n,q])=>run(b,j,n,q))}
}
const rows:ReturnType<typeof pair>[]=[]
const out:Record<string,unknown>={}
for(const [name,list] of Object.entries(sets)){
  const lines=[],checks=[]
  for(const c of list){
    const r=pair(c)
    assert.deepEqual(r,pair(c))
    if(c[5]) assert.deepEqual(r.plans,rows.find(z=>z.b.velocity.x===c[1])!.plans)
    if(c[3]) checks.push(audit(r.b))
    rows.push(r)
    lines.push(r.arms.map(({hit:h})=>h?
      (h.rolling?'':h.ok?'s':'!')+Math.round(h.tick*100)+'/'+Math.round(h.speed*100):'-').join(' '))
  }
  out[name]={lines,checks}
  if(process.argv.includes('--validation')) break
}
out.cost=[0,1,2].map(i=>{
  const a=rows.map(r=>r.arms[i])
  return [a.reduce((s,z)=>s+z.breaks,0),+Math.max(...a.map(z=>z.drift)).toFixed(3),
    Math.max(...a.map(z=>z.ready)),...Array.from({length:6},(_,k)=>
      a.filter(z=>z.hit && [...z.hit.flags,!z.hit.plant][k]).length)]
})
console.log(JSON.stringify(out))
if(process.argv.includes('--rows')) for(const r of rows) console.log(JSON.stringify(r))

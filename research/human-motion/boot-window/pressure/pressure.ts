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
type World=ReturnType<typeof initialWorld>
type Player=World['player']
function defender(y:number){
  const w=initialWorld(m),p=w.player
  p.x=-.25
  p.y=y
  p.facing-=Math.PI
  for(const b of p.boots){
    assert(!b.release)
    for(const v of [b.ankle,b.toe,b.heel,b.plant]) if(v){
      v.x=p.x-v.x
      v.y=y-v.y
    }
    if(b.plant) b.plant.heading-=Math.PI
  }
  return w
}
function disks(p:Player){
  return [{x:p.x,y:p.y,r:.30},...p.boots.map(b=>{
    const x=(b.toe.x+b.heel.x)/2,y=(b.toe.y+b.heel.y)/2
    return {x,y,r:.06+Math.max(...[b.toe,b.heel,b.ankle].map(v=>Math.hypot(x-v.x,y-v.y)))}
  })]
}
type D=ReturnType<typeof disks>
function gap([a,b]:D[],[c,d]:D[],end:number){
  let min=Infinity
  for(const [i,u] of a.entries()) for(const [j,v] of b.entries()){
    const x=u.x-v.x,y=u.y-v.y,dx=c[i].x-d[j].x-x,dy=c[i].y-d[j].y-y
    const t=Math.max(0,Math.min(end,-(x*dx+y*dy)/(dx*dx+dy*dy||1)))
    min=Math.min(min,Math.hypot(x+t*dx,y+t*dy)-Math.max(u.r,c[i].r)-Math.max(v.r,d[j].r))
  }
  return min
}
function race(open:Ball,[n,q]:number[],y:number,reverse=false){
  const w=[initialWorld(m)]
  if(y) w.push(defender(y))
  const order=w.map((_,i)=>i)
  if(reverse) order.reverse()
  let ball=open,start=-1,margin=10
  const circles=()=>w.map(z=>disks(z.player))
  let old=circles()
  for(let i=0;i<300;i++){
    const free=structuredClone(ball)
    advance(free,env)
    for(const k of order){
      const z=w[k],p=z.player,b=ball.position,v=ball.velocity
      z.ball=structuredClone(ball)
      step(z,k?{strafe:true,speed:2.25,direction:{
        x:b.x+.18*v.x-p.x,y:b.y+.18*v.y-p.y}}:input(i,n,q),m)
      if(!z.touch) assert.deepEqual(z.ball,free)
      if(!k && start<0 && p.kick>=0) start=i
    }
    const a=w[0].touch?.tick??Infinity,b=w[1]?.touch?.tick??Infinity
    const tick=Math.min(a,b)
    if(y){
      const next=circles()
      margin=Math.min(margin,gap(old,next,Math.min(1,tick-i)))
      old=next
    }
    if(tick===Infinity){ball=free;continue}
    const pre=structuredClone(ball)
    advance(pre,env,(tick-i)*DT)
    if(a===b) return {code:'T',tick,margin,pre}
    const z=w[+(b<a)],hit=z.touch!
    ball=z.ball
    assert(Math.hypot(hit.position.x-pre.position.x,hit.position.y-pre.position.y)<1e-8)
    const speed=Math.hypot(pre.velocity.x,pre.velocity.y),dy=ball.velocity.y-free.velocity.y
    const phase=start<0?-1:tick-start
    const ok=hit.side==='Right' && Math.abs(phase-center)<=8 && speed>=.5 &&
      dy>=3 && ball.velocity.y>=Math.abs(ball.velocity.x)
    return {code:b<a?'O':ok?'C':'P',tick,margin,pre,ball,phase,speed,dy,side:hit.side}
  }
  return {code:'M',tick:Infinity,margin}
}
const sets={
  validation:[[76,2,.32],[83,1.8,-.3],[96,2.15,0],[65,2.25,0]],
  fresh:[[77,1.85,.4],[80,1.95,.34],[82,1.75,.25],[86,1.9,-.45],[99,2.2,0],[64,2.35,0]]
}
const out:Record<string,string[]>={},rows:unknown[]=[]
const stamp=(t:number)=>Math.round(t*100)
for(const [name,list] of Object.entries(sets)){
  const lines:string[]=[]
  for(const [t,v,vy] of list) for(const vx of [v,-v]){
    const d=roll(0,0,vx,vy)
    for(let i=0;i<t;i++) advance(d,env)
    const b=roll(-.25-d.position.x,.46-d.position.y,vx,vy)
    const plan=(move:boolean)=>choose(b.position.x,b.position.y,vx,vy,move)
    const plans=[[0,0],plan(false),plan(true)]
    function test(y:number){
      const arms=plans.map(p=>{
        const r=race(b,p,y)
        assert.deepEqual(r,race(b,p,y))
        if(y) assert.deepEqual(r,race(b,p,y,true))
        return r
      })
      rows.push({name,t,vx,vy,y,b,plans,arms})
      return arms
    }
    const solo=test(0)
    const line=solo.map(r=>r.code==='M'?'-':r.code+stamp(r.tick)+'/'+stamp(r.speed!))
    for(const y of [1.55,1.75,1.95,2.15]){
      const arms=test(y)
      const excluded=arms.some(r=>r.margin<0)
      let mask=0,time=0
      arms.forEach((r,k)=>{
        if(r.code==='O'||r.code==='T'){
          if(mask) assert.equal(time,r.tick)
          time=r.tick
          mask+=1<<k
        }else{
          assert.equal(r.code,solo[k].code)
          assert.equal(r.tick,solo[k].tick)
        }
      })
      line.push((excluded?'X':'')+(arms.some(r=>r.code==='T')?'T'+arms.map(r=>r.code).join('')+':'+stamp(time):
        mask?mask+':'+stamp(time):'.'))
    }
    lines.push(line.join(' '))
  }
  out[name]=lines
  if(process.argv.includes('--validation')) break
}
console.log(JSON.stringify(out))
if(process.argv.includes('--rows')) for(const row of rows) console.log(JSON.stringify(row))

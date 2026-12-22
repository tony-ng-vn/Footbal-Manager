import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initialWorld,step} from '../../../../src/body/controller.ts'
import {parseMovements} from '../../../../src/body/movement.ts'
import {advance} from '../../../../src/physics/motion.ts'
import {DT,RADIUS,type Ball} from '../../../../src/physics/types.ts'

const m=parseMovements(readFileSync('public/motion/actions.bin').buffer)
assert.equal(m.tracks.Kick.hz,120)
const env={surface:'dry' as const,wind:{x:0,y:0,z:0}}
const home=initialWorld(m).ball.position.x,center=65.78217580864374
const input=(i:number,n:number,q:number)=>i<Math.abs(n)?
  {direction:{x:Math.sign(n),y:0},strafe:true,speed:2}:{kick:i===q}
const round=(x:number)=>+x.toFixed(3)
function probe(n:number){
  const w=initialWorld(m),p=w.player,q=Math.abs(n)
  w.ball.position.y=5
  let speed=0,idle=0,stop=-1
  for(let i=0;i<80;i++){
    if(i===q){speed=p.speed;idle=p.weights.Idle}
    if(i>=q && stop<0 && p.speed<.03) stop=i
    const open=p.speed<.03 && p.weights.Idle>.975
    step(w,input(i,n,q),m)
    if(i<q) continue
    assert.equal(p.pending,!open)
    if(p.kick>=0){
      assert(open)
      return [q,round(speed),round(idle),stop,i,i-q,round(i+center-8),Math.abs(p.x)]
    }
  }
  throw Error('gate')
}
const gate=[0,4,8,12,16].map(n=>{
  const g=probe(n)
  assert.deepEqual(g,probe(-n))
  return g
})
if(process.argv.includes('--gate')){console.log(gate);process.exit()}

function flight(b:Ball,t:number){
  const f=structuredClone(b)
  for(let i=0;i<t;i++) advance(f,env)
  return f
}
function plans(b:Ball){
  const error=(delay:number)=>flight(b,66+delay).position.x-home
  const x=error(56)
  const fixed=Math.sign(x)*Math.min(16,Math.round(Math.sqrt(Math.abs(x)/9)/DT))
  let short=0
  if(Math.abs(error(0))>.16) for(const g of gate.slice(1)){
    const dx=error(g[4])
    if(Math.abs(Math.abs(dx)-g[7])<=.09){short=Math.sign(dx)*g[0];break}
  }
  return [fixed,short]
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
    const free=flight(pre,1)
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
    assert(Math.abs(position.x-pre.position.x)<1e-8)
    const speed=Math.hypot(pre.velocity.x,pre.velocity.y),post=structuredClone(w.ball)
    const phase=start<0?-1:tick-start,dy=post.velocity.y-free.velocity.y
    const flags=[!a,phase<center-8,phase>center+8,dy<3,post.velocity.y<Math.abs(post.velocity.x)]
    const ok=!flags.some(Boolean),rolling=ok && speed>=.5
    hit={tick,side,part,phase,speed,pre,free,post,dy,flags,ok,rolling,plant:!!l.plant}
  }
  assert(ready)
  return {n,q,start,ready,breaks,drift,hit}
}
function pair(c:number[]){
  const [cross,v,j=0,far=0]=c,b=initialWorld(m).ball
  b.velocity.x=v
  b.spin.y=v/RADIUS
  b.position.x+=home-flight(b,cross).position.x
  b.position.y+=far
  const [f,s]=plans(b)
  const a=run(b,j,0,0),d=run(b,j,f,56),e=run(b,j,s,Math.abs(s))
  const wait=(t:number)=>t?run(b,j,0,t):a
  const arms=[a,d,e,wait(d.start),wait(e.start)]
  assert(arms[3].start===d.start && arms[4].start===e.start)
  return {c,b,arms}
}
const cases=(ticks:number[],v:number)=>ticks.flatMap(t=>[[t,v],[t,-v]])
const sets={
  validation:cases([52,66,84,110],2.2),
  fresh:cases([44,60,72,92,104,124],2.4),
  probes:[...cases([66],.91),...cases([66],.48)],
  far:[[72,2.4,0,2],[72,-2.4,0,2]],
  surprise:[[72,2.4,7],[72,-2.4,-7]]
}
const rows:ReturnType<typeof pair>[]=[]
const out:Record<string,unknown>={gate:gate.map(g=>g.map(round))}
for(const [name,list] of Object.entries(sets)){
  const data=list.map(c=>{
    const r=pair(c)
    assert.deepEqual(r,pair(c))
    if(c[2]){
      const ref=rows.find(z=>z.c[0]===c[0] && z.c[1]===c[1])!
      assert.deepEqual(r.arms.map(z=>[z.n,z.q]),ref.arms.map(z=>[z.n,z.q]))
    }
    rows.push(r)
    return r.arms
  })
  const totals=data[0].map((_,i)=>{
    let ok=0,roll=0,win=0,loss=0,later=0,miss=0,br=0,mm=0,ready=0
    const bad=[0,0,0,0,0,0]
    for(const r of data){
      const z=r[i],h=z.hit,a=r[0].hit
      if(!h) miss++
      if(h?.ok) ok++
      if(h?.rolling) roll++
      if(h?.rolling&&!a?.rolling) win++
      if(a?.rolling&&!h?.rolling) loss++
      if(a?.ok&&h?.ok&&h.tick>a.tick) later++
      br+=z.breaks
      mm=Math.max(mm,z.drift)
      ready=Math.max(ready,z.ready)
      if(h) [...h.flags,!h.plant].forEach((b,k)=>bad[k]+=+b)
    }
    return [ok,roll,win,loss,later,miss,br,round(mm),ready,...bad]
  })
  const times=data.map(r=>r.map(({hit:h})=>h?
    (h.ok?'':'!')+Math.round(100*h.tick)+'/'+Math.round(100*h.speed):'-').join(' '))
  out[name]={totals,times}
  if(process.argv.includes('--validation')) break
}
console.log(JSON.stringify(out))
if(process.argv.includes('--rows')) for(const r of rows) console.log(JSON.stringify(r))

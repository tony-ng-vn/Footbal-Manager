import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initialWorld,step} from '../../../src/body/controller.ts'
import {parseMovements} from '../../../src/body/movement.ts'
import {advance} from '../../../src/physics/motion.ts'
import {DT,RADIUS,type Ball,type Vec} from '../../../src/physics/types.ts'

const m=parseMovements(readFileSync('public/motion/actions.bin').buffer)
const air={surface:'dry' as const,wind:{x:0,y:0,z:0}}
const base=initialWorld(m)
assert.equal(m.tracks.Kick.hz,120)
while(!base.touch && base.tick<300) step(base,{kick:!base.tick},m)
assert.equal(base.touch?.side,'Right')
const center=base.touch!.tick
function plan(ball:Ball){
  const f=structuredClone(ball)
  for(let i=0;i<56+Math.round(center);i++) advance(f,air)
  const dx=f.position.x-base.touch!.position.x
  return Math.sign(dx)*Math.min(16,Math.round(Math.sqrt(Math.abs(dx)/9)/DT))
}
const sub=(a:Vec,b:Vec)=>[a.x-b.x,a.y-b.y,a.z-b.z]
const ends=['toe','heel'] as const
// Opening lateral offset and rolling speed, then optional hidden delta-v.
function trial([x,v,j]:number[],adapt:boolean,waitOnly=false){
  const w=initialWorld(m),p=w.player
  w.ball.position.x+=x
  w.ball.velocity.x=v
  w.ball.spin.y=v/RADIUS
  const n=adapt&&!waitOnly?plan(w.ball):0
  let start=-1,ready=0,drift=0,breaks=0,stance=p.boots[0],planted=0
  let hit=null
  for(let i=0;i<300;i++){
    if(j && i===54){
      assert(!w.touch)
      w.ball.velocity.x+=j
    }
    const boots=p.boots,before=structuredClone(w.ball),free=structuredClone(before)
    advance(free,air)
    step(w,hit?{}:i<Math.abs(n)?{direction:{x:Math.sign(n),y:0},strafe:true,speed:2}
      :{kick:i===(adapt?56:0)},m)
    if(start<0 && p.kick>=0) start=i
    const foot=p.boots[0]
    if(boots[0].plant && !foot.plant) breaks++
    if(foot.plant){
      planted++
      if(!boots[0].plant) stance=foot
      for(const k of ends) drift=Math.max(drift,Math.hypot(...sub(foot[k],stance[k]).slice(0,2)))
    }
    if(!hit){
      let first=Infinity,side='',part='',sweep
      for(const [a,b] of boots.entries()) for(const k of ends){
        const u=sub(before.position,b[k]),r=sub(free.position,p.boots[a][k])
        u[2]+=RADIUS
        r[2]+=RADIUS
        const d=r.map((z,h)=>z-u[h]),length=Math.hypot(...d)
        const along=-u.reduce((s,z,h)=>s+z*d[h],0)/length
        if(!(along>0)) continue
        const gap=Math.hypot(...u.map((z,h)=>z+d[h]*along/length))
        if(gap>RADIUS+.055) continue
        const t=Math.max(0,(along-Math.sqrt((RADIUS+.055)**2-gap**2))/length)
        if(t<=1 && t<first){
          first=t
          side=a?'Right':'Left'
          part=k
          sweep=[b[k],p.boots[a][k]]
        }
      }
      if(!w.touch){
        assert(first===Infinity)
        assert.deepEqual(w.ball,free)
      }else{
        const tick=w.touch.tick,phase=start<0?-1:tick-start
        assert(side===w.touch.side && Math.abs(tick-i-first)<1e-8)
        const post=w.ball.velocity,dv=sub(post,free.velocity)
        assert(Math.hypot(...dv)>1e-6)
        const early=phase<center-8,late=phase>center+8,wrong=side!=='Right'
        const weak=dv[1]<3,wide=post.y<Math.abs(post.x)
        hit={tick,phase,side,part,sweep,before,free,post:structuredClone(w.ball),dv,early,late,wrong,weak,wide,
          supported:!!foot.plant,ok:!(early||late||wrong||weak||wide)}
      }
    }
    if(!ready && start>=0 && p.kick<0 && p.speed<.03 && p.weights.Idle>.975) ready=w.tick
  }
  assert(ready)
  return {n,start,ready,drift,breaks,planted,hit,ok:!!hit?.ok}
}
const groups={
  dev:[[.1,0],[-.19,0],[-.3,1],[.6,-1]],
  validation:[[.04,0],[-.13,0],[.2,0],[.29,-1],[-.62,1],[.4,-1.1]],
  fresh:[[-.06,0],[.12,0],[-.18,0],[.21,0],[-.27,1],[.63,-1],[-.44,1.1],[.33,-1.12]],
  far:[[1,0],[-1,0]],
  surprise:[[.12,0,5],[-.27,1,-5]]
}
const rows:any[]=[],summary:any={center,columns:'ok miss weak wide early late wrong breaks unsupported maxMM ready'}
for(const [group,cases] of Object.entries(groups)){
  let wins=0,losses=0
  const arms=[0,1].map(()=>({ok:0,miss:0,weak:0,wide:0,early:0,late:0,wrong:0,
    breaks:0,unsupported:0,maxMM:0,ready:0}))
  for(const c of cases){
    const pair=arms.map((s,a)=>{
      const r=trial(c,!!a)
      assert.deepEqual(r,trial(c,!!a))
      if(c[2]) assert.equal(r.n,rows.find(z=>z.group==='fresh'&&z.c[0]===c[0]).pair[a].n)
      s.ok+=+r.ok
      s.miss+=+!r.hit
      for(const k of ['weak','wide','early','late','wrong'] as const) if(r.hit?.[k]) s[k]++
      s.breaks+=r.breaks
      if(r.hit&&!r.hit.supported) s.unsupported++
      s.maxMM=Math.max(s.maxMM,Math.round(r.drift*10000)/10)
      s.ready=Math.max(s.ready,r.ready)
      return r
    })
    rows.push({group,c,pair})
    if(pair[1].ok&&!pair[0].ok) wins++
    if(pair[0].ok&&!pair[1].ok) losses++
  }
  summary[group]=[wins,losses,...arms.map(s=>Object.values(s))]
  if(group==='dev'&&process.argv.includes('--dev')) break
}
console.log(JSON.stringify(summary))
if(process.argv.includes('--rows')) for(const row of rows) console.log(JSON.stringify(row))

// Post hoc diagnostic. Keep the original paired scoring and summary above intact.
if(process.argv.includes('--timing')){
  for(const {group,c,pair:[immediate,approach]} of rows){
    const wait=trial(c,true,true)
    assert.deepEqual(wait,trial(c,true,true))
    assert.equal(wait.start,approach.start)
    assert.equal(wait.ready,approach.ready)
    const describe=(r:ReturnType<typeof trial>)=>({
      ok:r.ok,contactMs:r.hit ? r.hit.tick*DT*1000 : null,
      readyMs:r.ready*DT*1000,breaks:r.breaks,part:r.hit?.part,
      incomingX:r.hit?.before.velocity.x,outgoingY:r.hit?.post.velocity.y,
    })
    console.log(JSON.stringify({group,c,immediate:describe(immediate),
      wait:describe(wait),approach:describe(approach)}))
  }
}

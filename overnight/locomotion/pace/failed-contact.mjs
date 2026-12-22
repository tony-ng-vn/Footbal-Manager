// Post-selection explanation only. Reproduce the adverse paired rows as saved.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
const root = process.cwd() + '/'
const dir = fileURLToPath(new URL('.',import.meta.url))
const lab = root + 'research/phase1/locomotion/pace/'
const { stock, approach, guided, start } = await import(lab + 'pace.ts')
const { simulate } = await import(root+'src/small-match/engine.ts')
const { contactDistance } = await import(root+'src/small-match/model.ts')
const { DT } = await import(root+'src/physics/types.ts')
const { drill, request, rolling, runner } = await import(root+'research/contact/drills.ts')
const { touches, speed } = JSON.parse(readFileSync(dir+'fresh.json'))
const cases = touches.filter(r => r.received && !r.trial.received)
function lookup(r, law, wanted) {
  const {side, cue, drift, offset} = r
  const angle=side*Math.PI/3, s=Math.sin(angle), c=Math.cos(angle)
  const players=[runner(-2.8,0,0,2.5), runner(.45,-side*5.5,side*Math.PI/2,.5,1,4)]
  const { from, options }=drill({players,seconds:1.5,
    ball:rolling(6*c-s*offset,6*s+c*offset,-speed*c,-speed*s),
    command: (p,t)=>p.team===0
      ? request({x:drift*(t-1.2),y:0},t<cue/20?0:angle,0,'receive')
      : request({x:.45,y:0},side*Math.PI/2,0,'press') })
  const startHash=createHash('sha256').update(JSON.stringify(from)).digest('hex')
  const history=[], reductions=[], requests=createHash('sha256')
  const motor=()=>{
    const inner=guided(law,start(),(step,p,t,gap,usual,ask)=>{
      if (p.id===players[0].id && ask<usual-1e-8)
        reductions.push({step,time:step*DT,x:p.x,speed:p.vx,gap,usual,ask})
    })
    let k=0
    return (p,cmd,f)=>{
      if (k++%6===0) requests.update(JSON.stringify(cmd))
      return inner(p,cmd,f)
    }
  }
  const match=simulate({...options,motor},{from,
    inspect(step,b,boots,p){
      const {x,y,facing,vx,vy}=p[0], boot=boots[0], ball=b.position
      const separation=Math.hypot(boot.x-ball.x,boot.y-ball.y)
      history.push({step,time:step*DT,x,y,facing,vx,vy,boot,ball,separation,clearance:separation-contactDistance})
    }})
  const touch=match.events.find(e=>e.kind==='touch'||e.kind==='strike')
  assert.equal(touch.player,wanted.first)
  assert.equal(touch.time,wanted.time)
  const before=history.filter(q=>q.time<touch.time)
  const closest=before.reduce((a,b)=>a.separation<b.separation?a:b)
  const common=history.find(p=>p.step===Math.floor(r.time/DT))
  return {startHash,requests:requests.digest('hex'),touch,firstBrake:reductions[0],brakes:reductions.length,
    common,closest,history, reductions}
}
const adverse = cases.map(r=>{
  const before=lookup(r,stock,r), after=lookup(r,approach,r.trial)
  assert.equal(before.startHash,after.startHash)
  assert.equal(before.requests,after.requests)
  for (let j=0;j<before.common.step;j++) assert.deepEqual(before.history[j].ball,after.history[j].ball)
  const dx=after.common.boot.x-before.common.boot.x
  console.log(r.side,r.cue,r.offset,'first brake',after.firstBrake?.time,'before',before.touch.time,
    'after',after.touch.time,'delta x',dx,'separation',before.common.separation,after.common.separation,'closest new',after.closest.separation)
  return {r,before,after,dx}
})
assert.equal(adverse.length,4)
writeFileSync(dir+'failed-contact.json',JSON.stringify({contactDistance,adverse})+'\n',{flag:'wx'})

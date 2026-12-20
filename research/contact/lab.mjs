// Compare the signals used by the two existing headless motors. Body Lab
// has two physical boots. The match has an effective disc and a phase flag.
import assert from 'node:assert/strict'
import { readFile,writeFile } from 'node:fs/promises'
import { initialWorld,placeBall,step } from '../../src/body/controller.ts'
import { DT,RADIUS } from '../../src/physics/types.ts'
import { motor } from '../../src/small-match/movement.ts'
import { runner,request } from './drills.ts'
import { fittedMotion } from './reach.mjs'

const motion = fittedMotion()
const distance = (p,q)=>Math.hypot(p.x-q.x,p.y-q.y)

function steady(speed) {
  const body = initialWorld(motion)
  body.ball = placeBall(body.player,5,5)
  const move = motor(), p = runner(0,0,Math.PI/2,speed)
  // Invert the existing straight-line braking profile for a constant pace.
  const ahead = Math.max(speed/4,speed*speed/14.4)
  const runs = [[],[],[]], active = []
  const warm = Math.round(2/DT)
  for (let k=1;k<=Math.round(10/DT);k++) {
    step(body,{ direction:{ x:0,y:1 },speed },motion)
    const [disc] = move([p],[request({ x:0,y:p.y+ahead },Math.PI/2)])
    if (k<warm) continue
    assert(Math.abs(body.player.speed-speed)<1e-6 && Math.abs(p.speed-speed)<1e-6)
    for (const [i,b] of [...body.player.boots,disc].entries()) {
      const root = i<2 ? body.player : p
      let a = active[i]
      if (a && a.plant!==b.plant) {
        if (a.start>warm) runs[i].push(a)
        a = undefined
      }
      if (b.plant) {
        a ??= { start:k,plant:b.plant,y:root.y,ankles:[] }
        a.span = root.y-a.y
        if (b.ankle) a.ankles.push(b.ankle)
      }
      active[i] = a
    }
  }
  const lab = runs[0].concat(runs[1])
  let high = 0, range = 0
  for (const { ankles } of lab) for (const p of ankles) {
    high = Math.max(high,p.z)
    for (const q of ankles) range = Math.max(range,distance(p,q))
  }
  const spans = group=>group.map(a=>a.span).sort((a,b)=>a-b)
  return { speed,lab:spans(lab),match:spans(runs[2]),high,range }
}

// Probe the stationary Lab kick. Until the first actual physical touch
// the ball is still. Check the swept heel and forefoot against that centre.
function kick(forward,left) {
  const w = initialWorld(motion), p = w.player
  w.ball = placeBall(p,forward,left)
  const centre = { ...w.ball.position,z:RADIUS }
  let closest,hit,peak = 0
  for (let k=0;k<2/DT;k++) {
    const previous = p.boots
    step(w,{kick:k===0},motion)
    peak = Math.max(peak,w.ball.position.z)
    if (hit) continue
    for (const [i,b] of p.boots.entries()) for (const part of ['toe','heel']) {
      const a = previous[i][part], end = b[part]
      const x = end.x-a.x, y = end.y-a.y, z = end.z-a.z
      const dx = centre.x-a.x, dy = centre.y-a.y, dz = centre.z-a.z
      const t = Math.max(0,Math.min(1,(dx*x+dy*y+dz*z)/(x*x+y*y+z*z||1)))
      const gap = u=>Math.hypot(dx-x*u,dy-y*u,dz-z*u)-RADIUS-.055
      const side = i?'Right':'Left'
      if (!w.touch && (!closest || closest.gap>gap(t))) closest = { side,part,gap:gap(t),time:(k+t)*DT }
      if (w.touch?.side!==side || Math.abs(gap(w.touch.tick-k))>1e-7) continue
      assert(!hit,'Ambiguous contact landmark')
      hit = { side,part,time:w.touch.tick*DT,otherPlanted:!!p.boots[1-i].plant,
        velocity:{forward:y/DT,left:x/DT,up:z/DT},exit:w.touch.speed }
    }
    assert.equal(!!hit,!!w.touch)
  }
  return { forward,left,hit,miss:hit?undefined:closest,peak }
}

const trace = JSON.parse(await readFile(process.argv[2],'utf8'))
const h = trace.hits.find(h=>h.eventIndex===trace.eventIndex)
const root = trace.estimates.geometry.root
assert.equal(h.incident.position.z,0,'Use a grounded contact')
const x = h.incident.position.x-root.x, y = h.incident.position.y-root.y
const c = Math.cos(root.facing), s = Math.sin(root.facing)
const forward = x*c+y*s, left = x*s-y*c
const kicks = [kick(forward,left),kick(forward,-.25),kick(.46,-.25),kick(.46,.25),kick(1.5,-.25)]
const strides = [1,1.35,1.5,2,2.8,3,4,5,6].map(steady)
const result = { seed:trace.seed,eventIndex:trace.eventIndex,strides,kicks }
const median = a=>(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
console.table(strides.map(({speed,lab,match,high,range})=>({ speed,lab:median(lab),match:median(match),high,range })))
console.table(kicks.map(({forward,left,hit,miss,peak})=>({ forward,left,gap:miss?.gap,
  footForward:hit?.velocity.forward,exit:hit?.exit,peak })))
await writeFile('artifacts/contact/lab-'+trace.seed+'-'+trace.eventIndex+'.json',JSON.stringify(result)+'\n')

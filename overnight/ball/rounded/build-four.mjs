import {read,swap,replaceBlock as section,block,digest} from './probe.mjs'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const names=process.argv.slice(2)
const load=n=>({code:read('versions/'+n+'/contact.ts'),ank:read('versions/'+n+'/ankle.ts')})
function emit(name,code,ank) {
 if(!names.includes(name))return
 mkdirSync(new URL('versions/'+name+'/',import.meta.url),{recursive:true})
 for(const [file,s] of [['contact.ts',code],['ankle.ts',ank]]){
   const rel='versions/'+name+'/'+file,dest=new URL(rel,import.meta.url)
   if(existsSync(dest))assert.equal(digest(read(rel)),digest(s))
   else writeFileSync(dest,s)
 }
 console.log('source',name,digest(code),digest(ank))
}
const stock=load('stock'),whole=load('whole')
const root=`// Use the actual partial advances, not an interpolation of the final
// velocity. A graze can enter and leave between two clear endpoints.
function entry(ball: Ball, free: Ball, start: Boot, end: Boot, elapsed: number, path: typeof travel) {
  const dx = end.x - start.x, dy = end.y - start.y
  const duration = (1 - elapsed) * DT
  function sample(u: number) {
    const { position: p, velocity: v } = u ? path(ball, u * duration) : ball
    const t = elapsed + u * (1 - elapsed)
    const { gap, normal: n } = bootSurface(p.x - start.x - t * dx, p.y - start.y - t * dy, p.z)
    const speed = (v.x - dx / DT) * n.x + (v.y - dy / DT) * n.y + v.z * n.z
    return { gap, speed }
  }
  const b = free.position
  const passes = bootSurface(b.x - end.x, b.y - end.y, b.z).gap > 0
  const initial = sample(0)
  let lo = 0
  if (initial.gap <= 0) {
    if (initial.speed <= 0) return 0
    // An opening overlap is not a new impact. A short arc can clear
    // the rim and fall back in this same interval.
    if (passes) return Infinity
    lo = crossing(0, u => sample(u).speed <= 0)
    if (sample(lo).gap <= 0) return Infinity
  }
  return crossing(lo, u => {
    const { gap, speed } = sample(u)
    return gap <= 0 || (passes && speed >= 0)
  })
}

`
let finite=section(whole.code,'// A flight can enter','function inward(',root)
finite=section(finite,'      if (raised && bootSurface','      if (u >= limit || u > first',`      if (raised) u = entry(ball, free, start[i], boot, elapsed, path)
`)
finite=section(finite,'      if (raised) {\n        if (gap >','        if (exit && firstExit',`      const swept = (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y - at.velocity.z * normal.z
      // A kick from rest is eligible on the turf. A separating boot
      // cannot kick through an overlap, even with a prepared swing.
      if (swept < 0) continue
      if (raised) {
        if (gap > 1e-12 || swept < 1e-6) continue
`)
emit('rim',finite,whole.ank)
finite=section(finite,'    // Keep the ground sweep.','    let first = limit',`    // Reject distant feet with a disc enlarged by the change in
    // horizontal speed. Refine only near a curved or decelerating path.
    const raised = a.z > 0 || ball.velocity.z !== 0
    const bend = remaining * DT * (Math.abs(free.velocity.x - ball.velocity.x) +
      Math.abs(free.velocity.y - ball.velocity.y))
`)
finite=swap(finite,'      if (raised) u = entry','      if (raised || (u > 0 && bend)) u = entry')
finite=swap(finite,'      if (swept < 0) continue\n      if (raised) {\n        if (gap > 1e-12 || swept < 1e-6) continue','      if (gap > 1e-12 || swept < 0 || (raised && swept < 1e-6)) continue\n      if (raised || bend) {')
emit('finite',finite,whole.ank)
const usePowered=`      // A closing swing can strike. If that motion cannot reach the
      // ball, the moving boot can still make an ordinary passive touch.
      const swing = Math.min(12, boot.swing)
      const powered = (swing * fx - at.velocity.x) * normal.x + (swing * fy - at.velocity.y) * normal.y -
        at.velocity.z * normal.z
      const strike = prepared(boot, command, p, spent.has(i)) &&
        normal.x * fx + normal.y * fy >= cos(.6) && powered >= 1e-6
      if (restart && !strike) continue
      if (!strike && swept < 1e-6) continue
      const foot = strike ? { x: swing * fx, y: swing * fy, z: 0 } : { x: dx / DT, y: dy / DT, z: 0 }
`
const both=section(finite,'      // Use the achieved swing','      const touched = strike',usePowered)
emit('both',both,whole.ank)
// Independent ground-only correction, with no inherited cylinder code.
// No retiming of any powered or passive response that stock already makes.
let catchOnly=swap(stock.code,'function inward(',`// Chord timing is only an estimate on rolling or sliding turf. Bracket
// a newly discovered catch on the actual free path. The turn of the
// relative velocity also brackets a graze between clear endpoints.
function catchTime(ball: Ball, start: Boot, end: Boot, elapsed: number) {
  const dx = end.x - start.x, dy = end.y - start.y
  let lo = 0, hi = 1
  for (let k = 0; k < 34; k++) {
    const u = (lo + hi) / 2, t = elapsed + u * (1 - elapsed)
    const { position: p, velocity: v } = travel(ball, u * (1 - elapsed) * DT)
    const x = p.x - start.x - t * dx, y = p.y - start.y - t * dy
    if (x*x + y*y <= contactDistance ** 2 || (v.x - dx / DT) * x + (v.y - dy / DT) * y >= 0) hi = u
    else lo = u
  }
  return hi
}

function inward(`)
catchOnly=swap(catchOnly,'      const u = approach','      let u = approach')
catchOnly=swap(catchOnly,'      const at = travel(ball, u * remaining * DT)','      let at = travel(ball, u * remaining * DT)')
catchOnly=swap(catchOnly,'      const normal = { x: nx / distance','      let normal = { x: nx / distance')
catchOnly=swap(catchOnly,'      const strike = prepared','      let strike = prepared')
catchOnly=swap(catchOnly,'      const foot = strike ?',`      // A weak swing cannot erase the passive sweep of the moving
      // boot. Preserve existing kicks and never spend a swing on a catch.
      if (strike && !restart && a.z === 0 && ball.velocity.z === 0 &&
          (swing * fx - at.velocity.x) * normal.x + (swing * fy - at.velocity.y) * normal.y < 1e-6 &&
          (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y >= 1e-6) {
        if (u > 0) {
          u = catchTime(ball, start[i], boot, elapsed)
          if (u >= limit || u > first + 1e-9) continue
          at = travel(ball, u * remaining * DT)
          const time = elapsed + u * remaining
          const x = at.position.x - start[i].x - time * dx, y = at.position.y - start[i].y - time * dy
          const d = Math.hypot(x, y)
          if (!d || d > contactDistance) continue
          normal = { x: x / d, y: y / d, z: 0 }
        }
        strike = false
      }
      const foot = strike ?`)
emit('catch',catchOnly,stock.ank)
// A zero broad-phase time belongs to the expanded disc, not necessarily
// the physical surface. Include initially close rolling balls in refinement.
for (const [n,src] of [['sphere',finite],['sweep',both]])
 emit(n,swap(src,'if (raised || (u > 0 && bend)) u = entry','if (raised || bend) u = entry'),whole.ank)
// Before freeze, correct an implementation error in the duration of
// uninterrupted support. Evaluate at most one connected span per boot.
function connected(code){
 return section(code,'  let covered = 0','  if (!covered) return travel',`  // Follow contiguous top support. At a handover, test the next sole
  // at the release instant. Any open interval restores free flight.
  let reach = 0
  for (let k = 0; k < start.length && reach < 1; k++) {
    const from = reach
    const at = from ? travel(ball, from * duration).position : p
    const t = elapsed + from * (1 - elapsed)
    for (let i = 0; i < start.length; i++) {
      const dx = end[i].x - start[i].x, dy = end[i].y - start[i].y
      if (Math.hypot(at.x - start[i].x - t * dx, at.y - start[i].y - t * dy) > bootRadius) continue
      if (Math.hypot(free.position.x - end[i].x, free.position.y - end[i].y) <= bootRadius) {
        reach = 1
        break
      }
      const leave = crossing(from, u => {
        const b = travel(ball, u * duration).position
        const time = elapsed + u * (1 - elapsed)
        return Math.hypot(b.x - start[i].x - time * dx, b.y - start[i].y - time * dy) > bootRadius
      })
      reach = Math.max(reach, leave)
    }
    if (reach === from) break
  }
  const covered = reach * duration
`)
}
for(const [model,source] of [['cylinder','rim'],['precise','sphere'],['unified','sweep']]){
 if(names.includes(model))emit(model,connected(load(source).code),whole.ank)
}

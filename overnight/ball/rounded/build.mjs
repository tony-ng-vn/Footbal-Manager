// Every source under versions is immutable after it is first exported.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {read,swap,replaceBlock as section,block,digest} from './probe.mjs'
const [, ,...names]=process.argv
const load=n=>({code:read('versions/'+n+'/contact.ts'),ank:read('versions/'+n+'/ankle.ts')})
function emit(name,code,ank){
 if(!names.includes(name))return
 mkdirSync(new URL('versions/'+name+'/',import.meta.url),{recursive:true})
 for(const [file,s] of [['contact.ts',code],['ankle.ts',ank]]){
   const rel='versions/'+name+'/'+file
   const dest=new URL(rel,import.meta.url)
   if(existsSync(dest))assert.equal(digest(read(rel)),digest(s))
   else writeFileSync(dest,s)
 }
 console.log('source',name,digest(code),digest(ank))
}
const stock=load('stock'),flat=load('flat')
const surface=`// The ball coordinate is bottom clearance. The nearest feature of the
// upright boot is the side, the flat top, or their common circular rim.
// The gap is measured along the outward normal, including at the rim.
export function bootSurface(x: number, y: number, z: number) {
  const d = Math.hypot(x, y)
  const radial = d - bootRadius, up = z + RADIUS - bootHeight
  if (radial <= 0 && up >= radial)
    return { gap: z - bootHeight, normal: { x: 0, y: 0, z: 1 } }
  if (up <= 0)
    return { gap: d - contactDistance, normal: { x: x / d, y: y / d, z: 0 } }
  const length = Math.hypot(radial, up)
  const k = radial / (d * length)
  return { gap: length - RADIUS, normal: { x: x * k, y: y * k, z: up / length } }
}

`
let geomAnk=swap(flat.ank,'export function aboveBootSide',surface+'export function aboveBootSide')
let geom=swap(flat.code,'aboveBootSide, bootHeight, give, onBootTop','bootHeight, bootSurface, give')
geom=section(geom,'// Only the upper surface','// A resting ball','')
geom=section(geom,'// An aerial graze','function inward(',`// A flight can enter and leave a convex boot between two clear samples.
// Bracket the first entry or closest approach, then check the true gap.
function flightEntry(ball: Ball, free: Ball, start: Boot, end: Boot, elapsed: number, path: typeof travel) {
  const dx = end.x - start.x, dy = end.y - start.y
  const b = free.position
  const passes = bootSurface(b.x - end.x, b.y - end.y, b.z).gap > 0
  return crossing(0, u => {
    const { position: p, velocity: v } = path(ball, u * (1 - elapsed) * DT)
    const t = elapsed + u * (1 - elapsed)
    const { gap, normal: n } = bootSurface(p.x - start.x - t * dx, p.y - start.y - t * dy, p.z)
    return gap <= 0 || (passes && (v.x - dx / DT) * n.x + (v.y - dy / DT) * n.y + v.z * n.z >= 0)
  })
}

`)
geom=section(geom,'    const d = Math.hypot(x, y)\n    if (d > contactDistance','  }\n}\n\nfunction resolve(',`    const { gap, normal } = bootSurface(x, y, p.z)
    if (gap > (contacts.some(c => c.index === i) ? give : 1e-9)) continue
    constraints.push({ index: i, strike: false, foot: { x: dx / DT, y: dy / DT, z: 0 }, normal })
`)
geom=section(geom,'    // The side and the upper face','    const bend = raised',`    // Keep the ground sweep. On a curved flight, use the wider disc
    // only to discard distant feet before testing the actual surface.
    const raised = a.z > 0 || ball.velocity.z !== 0
`)
geom=section(geom,'      if (bend && x*x','      const fx = cos(p.facing)',`      if (raised && bootSurface(x, y, a.z).gap > 0)
        u = flightEntry(ball, free, start[i], boot, elapsed, path)
      if (u >= limit || u > first + 1e-9) continue
      const at = path(ball, u * remaining * DT)
      const t = elapsed + u * remaining
      const nx = at.position.x - start[i].x - t * dx, ny = at.position.y - start[i].y - t * dy
      const { gap, normal } = bootSurface(nx, ny, at.position.z)
      if (raised) {
        if (gap > 1e-12) continue
        const approach = (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y - at.velocity.z * normal.z
        if (approach < 1e-6) continue
        if (exit && firstExit(a, at.position, last, field, home)) continue
        if (obstacle && frameImpact(ball, at, u * remaining * DT, Infinity, path, field)) continue
      }
`)
emit('shape',geom,geomAnk)
let fullAnk=section(geomAnk,'export function aboveBootSide','// Two facing runners',`// Use the same distance as the contact solver to decide when the ball
// has cleared a loaded boot, including on the way up past the rim.
export function separated(boot: Point, position: Ball['position']) {
  return bootSurface(position.x - boot.x, position.y - boot.y, position.z).gap > give
}

`)
fullAnk=section(fullAnk,'    // The spring must','    const left = loaded',`    // Keep a loaded spring from pressing into an obstructed return.
    const x = before[i].x - p.x, y = before[i].y - p.y
    const loaded = bootSurface(x, y, p.z).gap <= .00001 ||
      (p.z + RADIUS > bootHeight && bootSurface(x - offset.x, y - offset.y, p.z).gap <= 0)
`)
fullAnk=section(fullAnk,'  if (p.z > bootHeight) return','    const blocked = !!nearbyPost',`  // Only the horizontal offset can yield. Invert the same circular
  // section at the allowed overlap to find how far the foot must move.
  const up = p.z + RADIUS - bootHeight
  if (up >= RADIUS - give) return
  const reach = up <= 0 ? contactDistance - give : bootRadius + Math.sqrt((RADIUS - give) ** 2 - up * up)
  for (const [i, b] of feet.entries()) {
    const x = b.x - p.x, y = b.y - p.y
    if (x*x + y*y >= reach * reach) continue
    const d = Math.hypot(x, y)
    if (!d) continue
    const k = Math.min(deflectionSpeed * DT, reach - d) / d
`)
emit('whole',geom,fullAnk)

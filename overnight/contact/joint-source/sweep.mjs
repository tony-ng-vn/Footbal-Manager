// Keep the original ball integrator. A free piece ends at the first landing.
// The actual sphere crossing, not the relative chord's closest point, sets
// the contact time. Every query starts from the same incident ball.
import { DT, GRAVITY, RADIUS } from '../../../src/physics/types.ts'
import { advanceToPitch, DRAG, TURF } from '../../../src/physics/motion.ts'
import { bootRadius, lerp } from '../encounter/geometry.mjs'
import { add, dot, norm, scale, zero } from './impulse.mjs'

const reach = RADIUS+bootRadius
export const copy = b => ({ position:{ ...b.position }, velocity:{ ...b.velocity }, spin:{ ...b.spin } })
export const centre = p => ({ ...p, z:p.z+RADIUS })
export const locate = (m,t) => lerp(m.start,m.end,t/DT)
export const velocity = ({ start:a, end:b }) => ({ x:(b.x-a.x)/DT, y:(b.y-a.y)/DT, z:(b.z-a.z)/DT })
export const gap = (b,p) => norm(add(centre(b.position),p,-1))-reach

export function piece(before,env,duration) {
  const end = copy(before)
  const hit = advanceToPitch(end,env,duration)
  const h = hit ?? duration
  const at = t => {
    if (t === h) return end
    if (!t) return before
    const b = copy(before)
    advanceToPitch(b,env,t)
    return b
  }
  // x(t) = x(0) + t (v0 + v(t))/2 on this entire piece. Bound |dv/dt|.
  // Flight has constant acceleration. On turf, projecting the .4 slip
  // correction onto a disk of radius mu*g*t adds at most .4*drag + mu*g.
  // Shrinking by the remaining rolling distance is non-expansive in v.
  const ground = before.position.z === 0 && before.velocity.z === 0
  const drag = DRAG*dot(before.velocity,before.velocity)
  const turf = TURF[env.surface], f = turf.friction*GRAVITY
  const bound = ground ? 1.4*drag+f+turf.rolling*(1+.4*drag/f)
    : h ? norm(add(end.velocity,before.velocity,-1))/h : 0
  // Tighten the derivative bound at late, shallow returns. Flight is
  // parabolic. On a provably sliding piece the slip direction can rotate
  // by at most drag*t/(initialSlip-drag*h). Both this turn and its rate
  // contribute at most .4*drag each to the velocity derivative.
  let acceleration = zero, remainder = bound
  if (!ground && h) {
    acceleration = scale(add(end.velocity,before.velocity,-1),1/h)
    remainder = 0
  } else if (ground) {
    const { velocity:v, spin:w } = before
    const slip = { x:v.x-RADIUS*w.y, y:v.y+RADIUS*w.x, z:0 }
    if (norm(slip) > (drag+f/.4)*h) {
      acceleration = scale(slip,-f/norm(slip))
      remainder = 1.8*drag
    }
  }
  return { before,end,h,at,ground,bound,acceleration,remainder,landing:hit !== null }
}

// For a relative path d(t), |d'(t)-v| <= A*t. On [lo,hi], the distance
// to the line between endpoints is at most A*hi*(hi-lo)/2. Use that bound
// to reject open spans and bracket inward roots even between clear samples.
export function entry(flight, marker, elapsed) {
  const { before, h, at, bound:A } = flight
  const v = add(before.velocity,velocity(marker),-1)
  const relative = t => add(centre(at(t).position),locate(marker,elapsed+t),-1)
  const d = relative(0), r = norm(d), speed = norm(v)
  if (r < reach-1e-11) return { time:0, fault:'occupied marker' }
  // At neutral normal speed, motion along the sphere can still release
  // contact. In |d + v*t + (v_ball(t)-v_ball(0))*t/2|^2 the quadratic
  // coefficient is bounded below by |v|^2 - A*(r + |v|*h).
  if (Math.abs(r-reach)<1e-11 && Math.abs(dot(d,v))<r*1e-11) {
    if (speed*speed > A*(r+speed*h)) return null
    if (!speed && !norm(before.velocity) && !norm(before.spin) && flight.ground) return null
    return { time:0, fault:'unresolved tangent or sustained load' }
  }
  if (r <= reach && dot(d,v) < 0) return { time:0 }
  if (!h || r-reach > h*(speed+A*h/2)) return null
  let budget = 128
  function find(lo,hi,p,q) {
    const dx = add(q,p,-1), d2 = dot(dx,dx)
    const closest = d2 ? Math.min(1,Math.max(0,-dot(p,dx)/d2)) : 0
    const error = A*hi*(hi-lo)/2
    if (norm(add(p,dx,closest)) > reach+error+1e-14) return null
    // A root just processed may differ from zero by a few ulps.
    // The tangent plane proves release without skipping any time.
    if (lo === 0 && dot(d,v) > r*A*hi/2) return null
    const tangent = add(v,flight.acceleration,(lo+hi)/2)
    const deviation = norm(flight.acceleration)*(hi-lo)/2+flight.remainder*hi
    const variation = (Math.max(norm(p),norm(q))+error)*deviation+norm(tangent)*error
    const a = dot(p,tangent), b = dot(q,tangent)
    if (Math.min(a,b) > variation) return null
    if (Math.max(a,b) < -variation) {
      if (norm(q) > reach) return null
      for (let i=0; i<54; i++) {
        const mid = (lo+hi)/2
        if (mid === lo || mid === hi) break
        if (norm(relative(mid)) <= reach) hi = mid
        else lo = mid
      }
      return { time:hi }
    }
    if (--budget < 0 || hi-lo < 1e-14) return { time:lo, fault:'unresolved tangent or sustained load' }
    const mid = (lo+hi)/2, c = relative(mid)
    return find(lo,mid,p,c) ?? find(mid,hi,c,q)
  }
  return find(0,h,d,relative(h))
}

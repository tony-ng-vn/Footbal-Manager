import { Quaternion, Vector3 } from 'three'
import { boot, soleHeight } from '../../src/body/boots.ts'
import { rest, sides, type Side } from '../../src/body/rig.ts'
import { Surface } from '../../src/body/surface.ts'
import { bootRadius } from '../../src/small-match/model.ts'
import { RADIUS, type Vec } from '../../src/physics/types.ts'
import { pitch, type Actor } from './pose.ts'

// Sample the actual skinned shoe, including the bent toe, for an independent
// sphere-to-surface check. The solver still has just one horizontal disc.
function samples(side: Side) {
  const g = new Surface()
  boot(g,side,side==='Left' ? 1 : -1)
  const { position, skinWeight } = g.geometry().attributes
  const bind = (key: string) => new Vector3(...rest[side+key])
  return Array.from({length:position.count},(_,i) => {
    const p = new Vector3().fromBufferAttribute(position,i)
    return { f:p.clone().sub(bind('Foot')), t:p.sub(bind('ToeBase')), w:skinWeight.getY(i) }
  })
}
const shoes = {Left:samples(sides[0]),Right:samples(sides[1])}
// Inside wall at the right forefoot. Choose once in the bind pose.
const inside = shoes.Right.filter(p => Math.abs(p.f.z-.125)<.001 && p.f.x>0)

export function proxy({joints}: Actor) {
  const f = joints.RightFoot
  const inward = new Vector3(1,0,0).applyQuaternion(f.getWorldQuaternion(new Quaternion())).setY(0).normalize()
  // Fit the disc to the horizontal chord of a grounded sphere at this height.
  let best = -Infinity, point = new Vector3(), centre = new Vector3()
  for (const p of inside) {
    const v = f.localToWorld(p.f.clone()).lerp(joints.RightToeBase.localToWorld(p.t.clone()),p.w)
    const chord = Math.sqrt(Math.max(0,RADIUS**2-(v.y-RADIUS)**2))
    const extent = v.dot(inward)+chord
    if (extent>best) {
      best = extent
      point = v
      centre = point.clone().addScaledVector(inward,chord-RADIUS-bootRadius)
    }
  }
  return { x:centre.x, y:centre.z, surface:pitch(point), low:soleHeight('Right',f,joints.RightToeBase) }
}

export function gap({joints}: Actor, side: Side, ball: Vec) {
  const centre = new Vector3(ball.x,ball.z+RADIUS,ball.y)
  const f = joints[side+'Foot'].matrixWorld, t = joints[side+'ToeBase'].matrixWorld
  const a = new Vector3(), b = new Vector3()
  let d = Infinity
  for (const p of shoes[side]) {
    a.copy(p.f).applyMatrix4(f).lerp(b.copy(p.t).applyMatrix4(t),p.w)
    d = Math.min(d,a.distanceToSquared(centre))
  }
  return Math.sqrt(d)-RADIUS
}

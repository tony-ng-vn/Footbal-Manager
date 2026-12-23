// Port of the local Croqueta viewer. The same joint orientations can be
// applied with either the viewer's landmark translations or the bind lengths.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { jointNames, sides } from '../../src/body/rig.ts'
import { actor, capture } from './pose.ts'

const Y = new Vector3(0,1,0)
const mid = (a: Vector3,b: Vector3,t=.5) => a.clone().lerp(b,t)
const sub = (a: Vector3,b: Vector3) => a.clone().sub(b)
const unit = (a: Vector3) => a.clone().normalize()
const yaw = (r: number) => new Quaternion().setFromAxisAngle(Y,r)
function basis(x: Vector3,y: Vector3) {
  const z = x.clone().cross(y).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z).normalize(),unit(y),z))
}

export const pixelsPerMetre = 410, floor = 684
export function fit(points: number[][]) {
  if (points.length !== 33 || points.some(p => p.length !== 3 || !p.every(Number.isFinite)))
    throw Error('Expected 33 finite adjusted landmarks')
  const a = actor(), b = a.joints
  const p = points.map(([x,y,z]) => new Vector3(x,-y,z))
  const h = mid(p[23],p[24]), s = mid(p[11],p[12]), up = sub(s,h)
  const across = sub(p[11],p[12]), hip = sub(p[23],p[24])
  const scale = Math.max(397,Math.min(453,up.length()/.5))
  const pelvis = basis(mid(hip,across,.16),mid(Y,unit(up),.32)), torso = basis(across,up)
  function rotate(key: string, q: Quaternion) {
    const bone = b[key]
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(q))
    bone.updateWorldMatrix(true,false)
  }
  function place(key: string, point: Vector3) {
    const bone = b[key]
    bone.position.copy(bone.parent!.worldToLocal(sub(point,h).divideScalar(scale)))
    bone.updateWorldMatrix(true,false)
  }
  place('Hips',h)
  rotate('Hips',pelvis)
  for (const key of ['Spine','Spine1','Spine2']) rotate(key,torso)
  const ears = mid(p[7],p[8]), face = sub(p[0],ears), right = sub(p[7],p[8])
  const head = new Quaternion().setFromEuler(new Euler(
    Math.max(.12,Math.min(.85,-face.y/49+.12)), Math.atan2(-right.z*1.4,Math.max(5,right.x)),
    Math.atan2(right.y,Math.hypot(right.x,right.z)),'YXZ'))
  place('Neck',mid(s,ears,.29))
  rotate('Neck',torso.clone().slerp(head,.58))
  place('Head',mid(s,ears,.78))
  rotate('Head',head)
  for (const [j,k] of sides.entries()) {
    const dir = sub(p[31+j],p[29+j])
    dir.z = Math.max(dir.z,Math.sqrt(Math.max(0,92**2-dir.x**2-dir.y**2))*.86)
    const angle = Math.atan2(dir.x,dir.z)
    const pitch = Math.atan2(-dir.y+.23*dir.z,Math.hypot(dir.x,dir.z))-.08
    const leg = yaw(Math.atan2(-hip.z,hip.x)*.75+angle*.25)
    function aim(key: string, next: string, i: number, base: Quaternion) {
      const direction = unit(b[k+next].position).applyQuaternion(base)
      place(k+key,p[i+j])
      rotate(k+key,new Quaternion().setFromUnitVectors(direction,unit(sub(p[i+j+2],p[i+j]))).multiply(base))
    }
    aim('Arm','ForeArm',11,torso)
    aim('ForeArm','Hand',13,torso)
    aim('UpLeg','Leg',23,leg)
    aim('Leg','Foot',25,leg)
    place(k+'Hand',p[15+j])
    rotate(k+'Hand',b[k+'ForeArm'].getWorldQuaternion(new Quaternion()))
    place(k+'Foot',p[27+j])
    rotate(k+'Foot',new Quaternion().setFromEuler(new Euler(pitch,angle,0,'YXZ')))
  }
  const root = [(h.x-640)/pixelsPerMetre,0,0]
  const height = (floor+h.y)/pixelsPerMetre
  const fixed = { ...capture(a), root, hip:[0,height,h.z/pixelsPerMetre] }
  const reference = { ...fixed, scale:scale/pixelsPerMetre, hip:[0,height*pixelsPerMetre/scale,h.z/scale],
    offsets:jointNames.flatMap(k => b[k].position.toArray()) }
  return { reference, fixed }
}

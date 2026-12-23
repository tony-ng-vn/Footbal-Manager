import { Group, Quaternion, Vector3, type Bone, type Object3D } from 'three'
import { createSkeleton, jointNames, type Side } from '../../src/body/rig.ts'
import { soleHeight } from '../../src/body/boots.ts'

export function actor() {
  const { joints } = createSkeleton()
  const root = new Group()
  root.add(joints.Hips)
  root.updateMatrixWorld()
  return { root, joints }
}
export type Actor = { root: Object3D, joints: Record<string,Bone> }
export type Pose = {
  root: number[], yaw: number, hip: number[], q: number[]
  // Only the original screen-space fit may stretch the skeleton.
  offsets?: number[], scale?: number
}

export function capture({root,joints}: Actor): Pose {
  return { root: root.position.toArray(), yaw: root.rotation.y, hip: joints.Hips.position.toArray(),
    q: jointNames.flatMap(k => joints[k].quaternion.toArray()) }
}

export function apply({root,joints}: Actor, p: Pose) {
  root.position.fromArray(p.root)
  root.rotation.y = p.yaw
  root.scale.setScalar(p.scale ?? 1)
  jointNames.forEach((key,i) => {
    if (p.offsets) joints[key].position.fromArray(p.offsets,i*3)
    joints[key].quaternion.fromArray(p.q,i*4)
  })
  joints.Hips.position.fromArray(p.hip)
  root.updateMatrixWorld(true)
}

export function between(a: Pose, b: Pose, t: number): Pose {
  const mix = (x: number[],y: number[]) => x.map((n,i) => n + (y[i]-n)*t)
  const q: number[] = []
  for (let i=0;i<a.q.length;i+=4) Quaternion.slerpFlat(q,i,a.q,i,b.q,i,t)
  const angle = b.yaw-a.yaw
  return { root: mix(a.root,b.root), yaw: a.yaw+t*Math.atan2(Math.sin(angle),Math.cos(angle)),
    hip: mix(a.hip,b.hip), q }
}

// The renderer uses Y up and Z forward. Pitch values below use Z up.
export const pitch = (v: Vector3) => ({ x:v.x, y:v.z, z:v.y })
export function foot({joints}: Actor, side: Side) {
  const f = joints[side+'Foot'], t = joints[side+'ToeBase']
  return {
    ankle: pitch(f.getWorldPosition(new Vector3())),
    heel: pitch(f.localToWorld(new Vector3(0,-.09,-.055))),
    toe: pitch(t.localToWorld(new Vector3(0,.007,.082))),
    low: soleHeight(side,f,t)
  }
}

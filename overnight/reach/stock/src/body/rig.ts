import { Bone, Skeleton, type Vector3 } from 'three'

// Bind landmarks in metres, X left, Y up, Z forward. The neutral local rotations
// are identity so converted motion is independent of a DCC's bone roll choices.
type Point = [number, number, number]
export const rest: Record<string, Point> = {}
export const parents: Record<string, string> = {}
export const sides = ['Left', 'Right'] as const
export type Side = typeof sides[number]
export const prefix = 'mixamorig'

// Contact samples relative to the ankle in the bind pose. The final point
// covers the upward curve beyond the last pair of studs.
export const sole: Point[] = [
  [-.035, -.09, -.055], [.035, -.09, -.055],
  [-.035, -.09, .145], [.035, -.09, .145],
  [0, -.07, .20],
]

function joint(name: string, parent: string, x: number, y: number, z: number) {
  rest[name] = [x, y, z]
  parents[name] = parent
}

joint('Hips', '', 0, .92, 0)
joint('Spine', 'Hips', 0, 1, 0)
joint('Spine1', 'Spine', 0, 1.135, -.012)
joint('Spine2', 'Spine1', 0, 1.27, -.012)
joint('Neck', 'Spine2', 0, 1.455, -.012)
joint('Head', 'Neck', 0, 1.555, .009)
for (const side of sides) {
  const s = side === 'Left' ? 1 : -1
  joint(side+'Shoulder', 'Spine2', s*.04, 1.412, -.012)
  joint(side+'Arm', side+'Shoulder', s*.193, 1.403, 0)
  joint(side+'ForeArm', side+'Arm', s*.25, 1.13, -.019)
  joint(side+'Hand', side+'ForeArm', s*.287, .887, .053)
  joint(side+'UpLeg', 'Hips', s*.1, .92, 0)
  joint(side+'Leg', side+'UpLeg', s*.102, .503, .022)
  joint(side+'Foot', side+'Leg', s*.11, .09, 0)
  joint(side+'ToeBase', side+'Foot', s*.11, .033, .118)
}

export const jointNames = Object.keys(rest)

export function createSkeleton() {
  const joints: Record<string, Bone> = {}
  for (const name of jointNames) {
    const joint = joints[name] = new Bone()
    joint.name = prefix + name
    joint.position.fromArray(rest[name])
    const parent = parents[name]
    if (parent) {
      const [x, y, z] = rest[parent]
      joint.position.x -= x
      joint.position.y -= y
      joint.position.z -= z
      joints[parent].add(joint)
    }
  }
  joints.Hips.updateMatrixWorld()
  return { joints, skeleton: new Skeleton(Object.values(joints)) }
}

// Two-link reach with the bend direction supplied by the capture. The baker
// and live foot plant both use this solution. axis is a unit vector.
export function bend(origin: Vector3, axis: Vector3, length: number, upper: number, lower: number, pole: Vector3) {
  pole.addScaledVector(axis,-axis.dot(pole)).normalize()
  const along = (length*length + upper*upper - lower*lower) / (2*length)
  return pole.multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(axis,along).add(origin)
}

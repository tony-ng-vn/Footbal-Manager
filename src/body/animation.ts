import { AnimationAction, AnimationClip, AnimationMixer, Bone, LoopOnce, Quaternion, QuaternionKeyframeTrack,
  SkinnedMesh, Vector3, VectorKeyframeTrack } from 'three'
import { soleHeight } from './boots.ts'
import type { Athlete, Point } from './controller.ts'
import { actions, type Action, type Movements } from './movement.ts'
import { bend, prefix, sides, type Side } from './rig.ts'

export function makeClips({ tracks, width, bones }: Movements, selected: readonly Action[] = actions) {
  return selected.map(name => {
    const { samples, count, duration, hz } = tracks[name]
    const times = Float32Array.from({length:count}, (_,i) => i/hz)
    const root = new Float32Array(count*3)
    const rotation = bones.map(() => new Float32Array(count*4))
    const q = new Quaternion()
    for (let i=0; i<count; i++) {
      const start = i*width
      root.set(samples.subarray(start,start+3),i*3)
      rotation.forEach((buffer,j) => q.fromArray(samples,start+3+j*4).normalize().toArray(buffer,i*4))
    }
    return new AnimationClip(name,duration,[
      new VectorKeyframeTrack(prefix+'Hips.position',times,root),
      ...rotation.map((buffer,i) => new QuaternionKeyframeTrack(prefix+bones[i]+'.quaternion',times,buffer)),
    ]).optimize()
  })
}

const a = new Vector3(), b = new Vector3(), c = new Vector3()
const targets = [new Vector3(), new Vector3()], axis = new Vector3(), pole = new Vector3()
const Y = new Vector3(0,1,0)
const rotation = new Quaternion(), delta = new Quaternion(), ankle = new Quaternion()

function aim(bone: Bone, child: Bone, goal: Vector3) {
  a.setFromMatrixPosition(bone.matrixWorld)
  b.setFromMatrixPosition(child.matrixWorld).sub(a).normalize()
  c.subVectors(goal,a).normalize()
  rotation.setFromRotationMatrix(bone.parent!.matrixWorld)
  delta.setFromUnitVectors(b,c).multiply(rotation)
  bone.quaternion.premultiply(delta.premultiply(rotation.invert()))
  bone.updateMatrixWorld(true)
}

// Two-link IK in world space. Retain the captured bend plane and the foot
// orientation, including heel strike and toe roll. No changes to the root.
function reach(joints: Record<string,Bone>, side: Side, goal: Vector3, yaw: number) {
  const hip = joints[side+'UpLeg'], knee = joints[side+'Leg'], foot = joints[side+'Foot']
  if (!yaw && c.setFromMatrixPosition(foot.matrixWorld).distanceToSquared(goal)<1e-9) return
  ankle.setFromRotationMatrix(foot.matrixWorld).premultiply(delta.setFromAxisAngle(Y,-yaw))
  a.setFromMatrixPosition(hip.matrixWorld)
  b.setFromMatrixPosition(knee.matrixWorld)
  axis.subVectors(goal,a)
  const upper = knee.position.length(), lower = foot.position.length()
  const length = Math.max(.001,Math.min(axis.length(),upper+lower-.0003))
  axis.normalize()
  bend(a,axis,length,upper,lower,pole.subVectors(b,a))
  aim(hip,knee,pole)
  aim(knee,foot,goal)
  rotation.setFromRotationMatrix(knee.matrixWorld).invert()
  foot.quaternion.copy(rotation.multiply(ankle))
  foot.updateMatrixWorld(true)
}

export class Animator {
  readonly mixer: AnimationMixer
  readonly mesh: SkinnedMesh
  readonly joints: Record<string,Bone>
  private live: Record<Action,AnimationAction>
  private leftKick?: AnimationAction
  private review?: AnimationAction
  private prior: { bone: Bone, q: Quaternion }[]
  private modified = false
  private baseHeight = 0

  constructor(player: { mesh: SkinnedMesh, joints: Record<string,Bone> }, clips: AnimationClip[], leftKick?: AnimationClip) {
    this.mesh = player.mesh
    this.joints = player.joints
    this.prior = Object.values(this.joints).map(bone => ({ bone, q:new Quaternion() }))
    this.mixer = new AnimationMixer(this.mesh)
    this.live = Object.fromEntries(clips.map(clip => [clip.name,this.mixer.clipAction(clip).play()])) as Record<Action,AnimationAction>
    if (leftKick) this.leftKick = this.mixer.clipAction(leftKick).play()
  }

  private restore() {
    // Additive transforms must not accumulate on paused or identical keys.
    if (this.modified) {
      this.joints.Hips.position.y = this.baseHeight
      for (const {bone,q} of this.prior) bone.quaternion.copy(q)
    }
    this.modified = false
  }

  inspect(clip: AnimationClip, frame: number) {
    this.restore()
    if (this.review?.getClip() !== clip) {
      this.mixer.stopAllAction()
      this.review = this.mixer.clipAction(clip).setLoop(LoopOnce,1).play()
      this.review.clampWhenFinished = true
    }
    this.mesh.position.set(0,0,0)
    this.mesh.rotation.set(0,0,0)
    this.review.time = clip.tracks[0].times[frame]
    this.mixer.update(0)
    // Research kicks travel up to three metres inside a stationary mesh.
    // Keep culling and the light's shadow frustum attached to the player.
    this.mesh.boundingSphere?.center.copy(this.joints.Hips.position)
    this.mesh.updateMatrixWorld(true)
  }

  pose(p: Athlete, ball?: Point, left = false) {
    this.restore()
    if (this.review) {
      this.review.stop()
      this.review = undefined
      for (const key of actions) this.live[key].play()
      this.leftKick?.play()
    }
    this.mesh.position.set(p.x,0,p.y)
    this.mesh.rotation.y = Math.PI/2 - p.facing
    this.mesh.boundingSphere?.center.set(0,.94,0)
    if (this.leftKick) this.leftKick.enabled = this.live.Kick.enabled = false
    for (const key of actions) {
      const action = left && key === 'Kick' && this.leftKick ? this.leftKick : this.live[key]
      const weight = p.weights[key]
      action.enabled = weight>1e-7
      if (!action.enabled) continue
      action.weight = weight
      const duration = action.getClip().duration
      // Integrate cadence on the fixed clock rather than accumulating render
      // time. All moving tracks arrive at the same support phase on each tick.
      action.timeScale = key==='Idle'||key==='Kick' ? 1 : p.cadence*duration
      action.time = key==='Idle' ? p.idle : key==='Kick' ? Math.max(0,p.kick) : p.phase*duration
    }
    this.mixer.update(0)
    for (const {bone,q} of this.prior) q.copy(bone.quaternion)
    this.modified = true
    this.baseHeight = this.joints.Hips.position.y

    const { Spine1, Spine2, Head } = this.joints
    const lean = Math.atan(p.turnRate*p.speed/9.81)*.23
    Spine1.rotateZ(lean*.56)
    Spine2.rotateZ(lean*.44)
    Spine1.rotateX(.013*p.acceleration)
    if (ball) {
      const x = ball.x-p.x, y = ball.y-p.y
      const c = Math.cos(p.facing), s = Math.sin(p.facing)
      const yaw = Math.atan2(x*s-y*c,x*c+y*s)
      const attention = (1-p.weights.Kick)*Math.max(0,1-Math.hypot(x,y)/14)*Math.max(0,1-(yaw/2.55)**2)
      Spine2.rotateY(.10*yaw*attention)
      Head.rotateY(.52*yaw*attention)
      Head.rotateX(.18*attention)
    }
    this.mesh.updateMatrixWorld(true)
    let drop = 0
    for (const [i,side] of sides.entries()) {
      const boot = p.boots[i]
      const foot = this.joints[side+'Foot']
      const {x,y} = boot.ankle
      const low = soleHeight(side,foot,this.joints[side+'ToeBase'])
      const target = targets[i].set(x,foot.matrixWorld.elements[13]+boot.clearance-low,y)
      if (boot.clearance>.012) continue
      const d = a.setFromMatrixPosition(this.joints[side+'UpLeg'].matrixWorld).sub(target)
      const length = this.joints[side+'Leg'].position.length()+foot.position.length()-.0004
      drop = Math.max(drop,d.y-Math.sqrt(Math.max(0,length*length-d.x*d.x-d.z*d.z)))
    }
    if (drop>0) {
      this.joints.Hips.position.y -= Math.min(drop,.042)
      this.joints.Hips.updateMatrixWorld(true)
    }
    for (const [i,side] of sides.entries()) {
      reach(this.joints,side,targets[i],p.boots[i].yaw)
    }
  }

  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mesh)
    this.mesh.skeleton.dispose()
  }
}

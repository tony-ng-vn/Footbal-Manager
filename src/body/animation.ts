import { AnimationAction, AnimationClip, AnimationMixer, Bone, LoopOnce, MathUtils, type Object3D, Quaternion,
  QuaternionKeyframeTrack, SkinnedMesh, Vector3, VectorKeyframeTrack } from 'three'
import { soleHeight, toeAdjustment } from './boots.ts'
import { reverseWeight, type Point } from './controller.ts'
import type { MatchPose } from './contacts.ts'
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
const source = new Vector3(), limited = new Vector3()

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
function reach(joints: Record<string,Bone>, side: Side, goal: Vector3, yaw: number, swing: number, guard: number) {
  const hip = joints[side+'UpLeg'], knee = joints[side+'Leg'], foot = joints[side+'Foot']
  if (!yaw && c.setFromMatrixPosition(foot.matrixWorld).distanceToSquared(goal)<1e-9) return
  ankle.setFromRotationMatrix(foot.matrixWorld).premultiply(delta.setFromAxisAngle(Y,-yaw))
  a.setFromMatrixPosition(hip.matrixWorld)
  b.setFromMatrixPosition(knee.matrixWorld)
  source.setFromMatrixPosition(foot.matrixWorld).sub(a).normalize()
  axis.subVectors(goal,a)
  const upper = knee.position.length(), lower = foot.position.length()
  const span = upper+lower
  const requested = Math.max(Math.abs(upper-lower)+.001,axis.length())
  // Blend two reachable lengths. Clamping after the blend would keep the
  // knee locked until the swinging ankle came back within reach.
  let length = Math.min(requested,span-.0004)
  const free = .93*span, range = .056*span
  if (swing && length>free) {
    const soft = free+range*(1-Math.exp((free-requested)/range))
    length += (soft-length)*swing
  }
  axis.normalize()
  // Carry the original knee plane through the change of direction. Using
  // the old knee as a pole on the new axis can invert a near-straight leg.
  pole.subVectors(b,a).addScaledVector(source,-pole.dot(source))
  pole.applyQuaternion(delta.setFromUnitVectors(source,axis))
  // Track each knee over the wider foot without turning the planted boot.
  if (guard) pole.applyAxisAngle(axis, (side==='Left' ? -.23 : .23)*guard)
  limited.copy(a).addScaledVector(axis,length)
  bend(a,axis,length,upper,lower,pole)
  aim(hip,knee,pole)
  aim(knee,foot,limited)
  rotation.setFromRotationMatrix(knee.matrixWorld).invert()
  foot.quaternion.copy(rotation.multiply(ankle))
  foot.updateMatrixWorld(true)
}

// Signed angle between the forward axes projected onto the pitch.
function relativeYaw(from: Object3D, to: Object3D) {
  const a = from.matrixWorld.elements, b = to.matrixWorld.elements
  return Math.atan2(a[10]*b[8]-a[8]*b[10],a[8]*b[8]+a[10]*b[10])
}

// Project the pitch's vertical axis into each joint's local frame so a
// leaning player can look over a shoulder without tipping the chin up.
function glance(bone: Bone, yaw: number) {
  const m = bone.matrixWorld.elements
  bone.rotateOnAxis(axis.set(m[1],m[5],m[9]).normalize(),yaw)
}

export class Animator {
  readonly mixer: AnimationMixer
  readonly mesh: SkinnedMesh
  readonly joints: Record<string,Bone>
  private live: Record<Action,AnimationAction>
  private backward: Partial<Record<Action,AnimationAction>> = {}
  private leftKick?: AnimationAction
  private review?: AnimationAction
  private prior: { bone: Bone, q: Quaternion }[]
  private modified = false
  private base = new Vector3()

  constructor(player: { mesh: SkinnedMesh, joints: Record<string,Bone> }, clips: AnimationClip[], leftKick?: AnimationClip) {
    this.mesh = player.mesh
    this.joints = player.joints
    this.prior = Object.values(this.joints).map(bone => ({ bone, q:new Quaternion() }))
    this.mixer = new AnimationMixer(this.mesh)
    this.live = Object.fromEntries(clips.map(clip => [clip.name,this.mixer.clipAction(clip).play()])) as Record<Action,AnimationAction>
    if (leftKick) {
      this.leftKick = this.mixer.clipAction(leftKick).play()
      // Allocate the secondary clocks in a fixed order. Quaternion blending
      // must produce the same result on a direct seek as on first playback.
      for (const key of ['Walk','Jog','Sprint'] as const) {
        const clip = this.live[key].getClip()
        const reverse = new AnimationClip(key+'Back',clip.duration,clip.tracks)
        this.backward[key] = this.mixer.clipAction(reverse).play()
      }
    }
  }

  private restore() {
    // Additive transforms must not accumulate on paused or identical keys.
    if (this.modified) {
      this.joints.Hips.position.copy(this.base)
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

  pose(p: MatchPose, ball?: Point, left = false) {
    this.restore()
    if (this.review) {
      this.review.stop()
      this.review = undefined
      for (const key of actions) this.live[key].play()
      this.leftKick?.play()
      for (const action of Object.values(this.backward)) action.play()
    }
    this.mesh.position.set(p.x,0,p.y)
    this.mesh.rotation.y = Math.PI/2 - p.facing
    this.mesh.boundingSphere?.center.set(0,.94,0)
    if (this.leftKick) this.leftKick.enabled = this.live.Kick.enabled = false
    for (const key of actions) {
      const action = left && key === 'Kick' && this.leftKick ? this.leftKick : this.live[key]
      const weight = p.weights[key]
      const reverse = weight*reverseWeight(p,key)
      const other = this.backward[key]
      if (other) {
        other.enabled = reverse>1e-7
        if (other.enabled) {
          other.weight = reverse
          other.time = p.retreat!.phase*other.getClip().duration
        }
      }
      action.enabled = weight-reverse>1e-7
      if (!action.enabled) continue
      action.weight = weight-reverse
      const duration = action.getClip().duration
      // Integrate cadence on the fixed clock rather than accumulating render
      // time. All moving tracks arrive at the same support phase on each tick.
      action.timeScale = key==='Idle'||key==='Kick' ? 1 : p.cadence*duration
      action.time = key==='Idle' ? p.idle : key==='Kick' ? Math.max(0,p.kick) : p.phase*duration
    }
    this.mixer.update(0)
    for (const {bone,q} of this.prior) q.copy(bone.quaternion)
    this.modified = true
    this.base.copy(this.joints.Hips.position)

    const { Hips, Spine1, Spine2, Neck, Head, LeftArm, RightArm } = this.joints
    const drive = p.swingTurn === undefined ? 0 : p.weights.Kick
    const guard = (p.guard ?? 0)*(1-drive)
    const brace = Math.max(guard,(p.brace ?? 0)*(1-drive))
    // During a change of support both feet may carry some load.
    const shift = (p.support?.[0]?.weight ?? 0) - (p.support?.[1]?.weight ?? 0)
    if (drive || brace || shift) {
      const swing = p.swingTurn ?? 0
      Hips.position.x += .024*shift
      Hips.position.y -= .047*brace
      if (guard) {
        Hips.position.y -= .048*guard
        Hips.position.z -= .036*guard
        LeftArm.rotateX(-.34*guard)
        RightArm.rotateX(-.34*guard)
        this.joints.LeftForeArm.rotateX(-.28*guard)
        this.joints.RightForeArm.rotateX(-.28*guard)
        Head.rotateX(-.15*guard)
      }
      Hips.rotateY(-.22*swing)
      Spine1.rotateX(.16*brace+.12*drive+.14*guard)
      Spine2.rotateY(.29*swing)
      Spine2.rotateZ(-.09*shift)
      LeftArm.rotateZ(.26*brace+.11*drive)
      RightArm.rotateZ(-.26*brace-.11*drive)
    }
    // Share the force direction across the pelvis and shoulder girdle.
    // Rotating the trunk moves both captured arms with it.
    const load=p.load
    if(load){
      const c=Math.cos(p.facing),s=Math.sin(p.facing)
      const pitch=Math.atan((load.ax*c+load.ay*s)/9.81)
      const bank=Math.atan((load.ay*c-load.ax*s)/9.81)
      const twist=MathUtils.clamp(load.yaw*.04,-.22,.22)
      Hips.rotateX(.19*pitch)
      Hips.rotateZ(.22*bank)
      Hips.rotateY(twist)
      Spine1.rotateX(.28*pitch)
      Spine1.rotateZ(.25*bank)
      Spine2.rotateY(-1.3*twist)
      Neck.rotateX(-.24*pitch)
    }
    const lean = load ? 0 : Math.atan(p.turnRate*p.speed/9.81)*.23
    Spine1.rotateZ(lean*.56)
    Spine2.rotateZ(lean*.44)
    if(!load) Spine1.rotateX(.013*p.acceleration)
    const chestShare = .18
    let scan: number | undefined
    if (p.gaze !== undefined) {
      const angle = p.facing-p.gaze
      scan = MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.32,1.32)
      Spine2.rotateY(chestShare*scan)
    } else if (ball) {
      const x = ball.x-p.x, y = ball.y-p.y
      const c = Math.cos(p.facing), s = Math.sin(p.facing)
      const yaw = Math.atan2(x*s-y*c,x*c+y*s)
      const attention = (1-p.weights.Kick)*Math.max(0,1-Math.hypot(x,y)/14)*Math.max(0,1-(yaw/2.55)**2)
      Spine2.rotateY(.10*yaw*attention)
      Head.rotateY(.52*yaw*attention)
      Head.rotateX(.18*attention)
    }
    this.mesh.updateMatrixWorld(true)
    if (scan !== undefined) {
      // The recorded bearing includes eye movement. Keep some of the
      // captured glance and limit the final head turn relative to the chest.
      const current = relativeYaw(Spine2,Head)
      const target = relativeYaw(Spine2,this.mesh)+scan
      const glanceYaw = MathUtils.lerp(current+(1-chestShare)*scan,target,.75)
      const turn = MathUtils.clamp(glanceYaw,-1.1,1.1)-current
      glance(Neck,turn/3)
      glance(Head,turn*2/3)
      Neck.updateMatrixWorld(true)
    }
    let drop = 0
    for (const [i,side] of sides.entries()) {
      const boot = p.boots[i]
      const foot = this.joints[side+'Foot']
      const support = p.support?.[i]
      if (support) {
        // Match the planted heading in world space, independently of a
        // rolling pelvis. Release the sole before turning into the next step.
        const {weight,heading} = support
        rotation.setFromRotationMatrix(foot.parent!.matrixWorld).invert()
        foot.quaternion.slerp(rotation.multiply(delta.setFromAxisAngle(Y,Math.PI/2-heading)),weight)
        this.joints[side+'ToeBase'].quaternion.slerp(delta.identity(),weight)
        foot.updateMatrixWorld(true)
      }
      const {x,y} = boot.ankle
      const toe = this.joints[side+'ToeBase']
      const low = soleHeight(side,foot,toe)
      const target = targets[i].set(x,foot.matrixWorld.elements[13]+boot.clearance-low,y)
      const impact = p.contact?.foot===i ? p.contact : undefined
      if (impact) {
        const {weight,ball} = impact
        const offset = weight*toeAdjustment(side,foot,toe,target,ball)
        target.x += offset*ball.nx
        target.z += offset*ball.ny
      }
      const contact = impact?.weight ?? 0
      if (!contact && boot.clearance>.065) continue
      // Leave a little knee bend under load. Ease the pelvis down as the
      // foot lands, keeping the original limb lengths and the 42 mm limit.
      const d = a.setFromMatrixPosition(this.joints[side+'UpLeg'].matrixWorld).sub(target)
      const reserve = .011*Math.max(support?.weight ?? 0,contact)
      const length = this.joints[side+'Leg'].position.length()+foot.position.length()-.0004-reserve
      const need = d.y-Math.sqrt(Math.max(0,length*length-d.x*d.x-d.z*d.z))
      const landing = Math.max(contact,1-MathUtils.smoothstep(boot.clearance,.003,.065))
      drop = Math.max(drop,Math.min(.042,need)*landing)
    }
    if (drop>0) {
      this.joints.Hips.position.y -= drop
      this.joints.Hips.updateMatrixWorld(true)
    }
    for (const [i,side] of sides.entries()) {
      const { clearance, yaw } = p.boots[i]
      const kick = (i===0)===left ? Math.min(3*drive,MathUtils.smoothstep(clearance,0,.025)) : 0
      const load = p.support?.[i]?.weight ?? 0
      const release = MathUtils.smoothstep(load,0,.35)*MathUtils.smoothstep(clearance,.004,.032)
      reach(this.joints,side,targets[i],yaw,Math.max(kick,release),guard)
    }
  }

  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mesh)
    this.mesh.skeleton.dispose()
  }
}

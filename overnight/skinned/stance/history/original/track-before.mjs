// Only for recordings in which the opposite boot retained its ordinary gait.
// The original movement, body mixer, pelvis placement and reach solve stay in
// charge. No delivery, impulses, camera, requested landing or ball target here.
import { SkinnedMesh } from 'three'
import { Animator, makeClips } from '../../../src/body/animation.ts'
import { soleHeight } from '../../../src/body/boots.ts'
import { gait } from '../../../src/body/controller.ts'
import { createSkeleton, sides } from '../../../src/body/rig.ts'
import { motion } from '../feet/feet.mjs'
import { frameAt } from '../skinned/replay.mjs'
import { unroll, world } from './geometry.mjs'
import { fromMarkers } from './inverse.mjs'

// The archive keeps only mixed weights, including frames with 100% Kick.
// Replay the original one-step gait filter on recorded speeds from the first
// unmixed frame. Retain *recorded* clocks and boots even in the shadow mixer.
export function ordinaryFrames(frames) {
  if (frames[0].weights.Kick) throw Error('An initial ordinary gait sample is required')
  const weights = { ...frames[0].weights }
  return frames.map((f,k)=>{
    if (k) gait(motion.Right,{ ...poseInput(f), weights, kick:-1 },false)
    return { ...f, weights:{ ...weights }, kick:-1 }
  })
}

function poseInput(f) {
  return { y:0, vy:0, facing:0, turnRate:0, acceleration:0, speed:f.vx, ...f }
}

// The encounter records a second, oblique straight lane. Its world translation
// must survive fractional poses too. No change to the archived boot sampler.
export function sample(frames,step) {
  const f = frameAt(frames,step,motion.Right.tracks.Idle.duration)
  if (Number.isInteger(step) || frames[0].y===undefined) return poseInput(f)
  const a = frames[Math.floor(step)], b = frames[Math.ceil(step)], t = step%1
  if (a.facing!==b.facing) throw Error('Only straight recorded lanes are supported')
  return poseInput({ ...f, y:a.y+(b.y-a.y)*t, vy:b.vy, speed:b.speed, facing:a.facing })
}

function skeletonOnly() {
  const mesh = new SkinnedMesh(), { joints,skeleton } = createSkeleton()
  mesh.add(joints.Hips)
  mesh.bind(skeleton)
  return { mesh,joints }
}

class SeparateTrack extends Animator {
  placeLeg(side,target,yaw,swing,guard) {
    const track = this.track
    if (!track || track.side!==side) return super.placeLeg(side,target,yaw,swing,guard)
    const foot = this.joints[side+'Foot'], toe = this.joints[side+'ToeBase']
    foot.quaternion.copy(world(foot.parent).invert().multiply(track.rotation))
    toe.quaternion.copy(track.toe)
    foot.updateMatrixWorld(true)
    target.y = foot.matrixWorld.elements[13] + track.boot.clearance - soleHeight(side,foot,toe)
    if (track.unroll && track.boot.plant) {
      const {base} = unroll(target,track.rotation,world(toe))
      target.x += track.boot.plant.x-base.x
      target.z += track.boot.plant.y-base.z
    }
    // The reference rotation is already in world space, including plant yaw.
    return super.placeLeg(side,target,0,swing,guard)
  }
}

export function replay(model,frames,swingSide,mode='gait') {
  if (!['original','gait','anchor','keys','markers','markerKeys'].includes(mode) || !sides.includes(swingSide)) throw Error('Unknown track')
  const clips = makeClips(motion.Right)
  const actor = new SeparateTrack(model,clips,makeClips(motion.Left,['Kick'])[0])
  const side = swingSide==='Left' ? 'Right' : 'Left'
  const ordinary = ['original','markers','markerKeys'].includes(mode) ? null : ordinaryFrames(frames)
  const stride = ordinary && new Animator(skeletonOnly(),clips)
  function orientation(step) {
    stride.pose(sample(ordinary,step))
    return {rotation:world(stride.joints[side+'Foot']), toe:stride.joints[side+'ToeBase'].quaternion.clone()}
  }
  const keys = new Map()
  function key(k) {
    if (!keys.has(k)) keys.set(k,mode==='markerKeys' ? fromMarkers(frames[k].boots[sides.indexOf(side)]) : orientation(k))
    return keys.get(k)
  }
  function between(step) {
    if (Number.isInteger(step)) return key(step)
    const a = key(Math.floor(step)), b = key(Math.ceil(step))
    return { rotation:a.rotation.clone().slerp(b.rotation,step%1), toe:a.toe.clone().slerp(b.toe,step%1) }
  }
  return step=>{
    const f = sample(frames,step)
    actor.track = undefined
    if (mode!=='original' && f.weights.Kick>1e-7) {
      actor.track = { side, boot:f.boots[sides.indexOf(side)], unroll:mode==='anchor',
        ...(mode==='keys'||mode==='markerKeys' ? between(step) : mode==='markers' ? fromMarkers(f.boots[sides.indexOf(side)]) : orientation(step)) }
    }
    actor.pose(f,undefined,swingSide==='Left')
    return f
  }
}

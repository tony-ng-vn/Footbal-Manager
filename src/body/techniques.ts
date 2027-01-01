import { MathUtils, Quaternion, type Bone } from 'three'
import { TICK_HZ, type Frame } from '../types.ts'
import type { MatchEvent } from '../small-match/model.ts'
import type { Library, Take } from './athlete.ts'
import { footImpact } from './contacts.ts'

// A replay records impulses, not technique names. Use the short outgoing
// segment only to choose a performance, never to steer a foot or the ball.
export function technique(event: MatchEvent, facing: number, left: boolean, height: number, after: Frame['ball']) {
  const dx = after.x-event.position.x, dy = after.y-event.position.y
  const forward = dx*Math.cos(facing)+dy*Math.sin(facing)
  const inside = (dy*Math.cos(facing)-dx*Math.sin(facing))*(left ? 1 : -1)
  const angle = Math.atan2(inside,forward)
  if (event.kind==='touch' || event.action==='carry') {
    if (forward<-.12) return 'SoleDrag'
    if (inside>.15 && angle>.55) return 'InsideCut'
    return event.action==='carry' || forward>.35 ? 'Carry' : 'Cushion'
  }
  if (height>.08) return 'Volley'
  if (after.z-height>.25 && (event.speed ?? 0)<19) return 'Chip'
  if (event.action==='shoot' || (event.speed ?? 0)>21) return 'PowerShot'
  if (angle<-.32) return 'OutsidePass'
  return angle>.38 ? 'CurvePass' : 'InsidePass'
}

type Cue = { time: number, take: Take, span: number }
export type Performance = { bones: string[], take: Take, frame: number, weight: number }

export function performances(library: Library, id: string, frames: Frame[], events: readonly MatchEvent[],
  footAt: (time: number, player: Frame['players'][number]) => number | undefined) {
  const cues: Cue[] = []
  for (const event of events) {
    if (event.player!==id || !footImpact(event)) continue
    const i = Math.floor(event.time*TICK_HZ)
    const frame = frames[i], player = frame?.players.find(p=>p.id===id)
    if (!player) continue
    const foot = footAt(event.time,player)
    if (foot===undefined) continue
    const after = frames[Math.min(i+3,frames.length-1)].ball
    const name = technique(event,player.facing,foot===0,frame.ball.z,after)
    const take = library.clips[name+(foot===0?'_L':'_R')]
    const cue = {time:event.time,take,span:event.kind==='strike' ? .36 : .22}
    // A burst of passive impulses around a strike is one gesture.
    const last = cues.at(-1)
    if (last && cue.time-last.time<.15) {
      if (cue.span>last.span) cues[cues.length-1] = cue
    } else cues.push(cue)
  }

  return (time: number): Performance | undefined => {
    for (const [i,cue] of cues.entries()) {
      const dt = time-cue.time
      if (dt<-.36) break
      if (Math.abs(dt)>=cue.span) continue
      const neighbour = cues[dt<0 ? i-1 : i+1]
      const end = neighbour ? Math.min(cue.span,Math.abs(cue.time-neighbour.time)/2) : cue.span
      if (Math.abs(dt)>=end) continue
      const weight = 1-MathUtils.smoothstep(Math.abs(dt)/end,.32,1)
      return {bones:library.bones,take:cue.take,frame:cue.take.focus+dt*library.hz,weight}
    }
  }
}

const a = new Quaternion(), b = new Quaternion()

// Blend on the absolute strip clock before the existing look, plant and IK
// passes. Let the stride keep some influence over the knee and ankle planes.
export function applyPerformance(joints: Record<string,Bone>, {bones,take,frame,weight}: Performance) {
  const stride = bones.length*4
  const f = MathUtils.clamp(frame,0,take.rotations.length/stride-1)
  const lo = Math.floor(f)*stride, hi = Math.ceil(f)*stride
  for (const [i,name] of bones.entries()) {
    a.fromArray(take.rotations,lo+i*4).normalize()
    b.fromArray(take.rotations,hi+i*4).normalize()
    const blend = name==='Hips' || /Leg|Foot|ToeBase/.test(name) ? .55 : 1
    joints[name].quaternion.slerp(a.slerp(b,f%1),weight*blend)
  }
}

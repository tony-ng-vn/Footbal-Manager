import { DT, RADIUS, type Ball } from '../../src/physics/types.ts'
import { recover, yieldToBall, type Ankles } from '../../src/small-match/ankle.ts'
import { type Boot, type Intent, type Runner } from '../../src/small-match/model.ts'
import { stepBall } from '../../src/small-match/rules/contact.ts'
import { actor, apply, between, type Pose } from './pose.ts'
import { gap, proxy } from './shoe.ts'

export const modes = ['hit','shift','miss','absent','disabled','raised','far'] as const
type Mode = typeof modes[number]
const runner: Runner = { id:'pilot', number:8, team:0, keeper:false, facing:0, x:0,y:0,vx:0,vy:0 }
const passive: Intent = { action:'receive',target:{x:0,y:0},facing:0,swing:0,reason:'recorded step' }
const boot = ({x,y}:{x:number,y:number}): Boot => ({x,y,plant:0,phase:0,swing:0})
const start = 300, end = 378
export function simulate(poses: {grounded: Pose, raised: Pose}[], mode: Mode) {
  const offset = mode==='miss' ? .3 : mode==='shift' ? .1 : mode==='far' ? 2 : 0
  const initial: Ball = { position:{x:-.58,y:.22+offset,z:0},velocity:{x:-1.1,y:0,z:0},
    spin:{x:0,y:-1.1/RADIUS,z:0} }
  let ball = mode==='absent' ? null : initial, free = ball
  const ankles: Ankles = new Map(), body = actor(), events = [], frames = []
  let prior: ReturnType<typeof proxy> | undefined
  for (let tick=start;tick<=end;tick++) {
    const pose = mode==='raised' ? poses[tick].raised : poses[tick].grounded
    apply(body,pose)
    const proposed = proxy(body), boots = [boot(proposed)]
    let enabled = false
    if (prior && ball && free) {
      const before = [boot(prior)]
      recover(ankles,boots,ball,before)
      // The match solver checks ball height only. Require the instep to
      // overlap the vertical span of a ground ball throughout the sweep.
      enabled = mode!=='disabled' && [prior,proposed].every(p =>
        p.low<2*RADIUS && p.surface.z>=0 && p.surface.z<2*RADIUS)
      free = stepBall(free,[],[],{start:[],end:[],spent:new Set()},0).ball
      const step = stepBall(ball,enabled?[runner]:[],enabled?[passive]:[],
        { start:before,end:boots,spent:new Set(),ankles },0)
      if (step.contacts.length>1) throw Error('Multiple impulses need a substep trace')
      for (const c of step.contacts) {
        const t = c.fraction, at = c.incident.position
        const x = at.x-prior.x-t*(boots[0].x-prior.x), y = at.y-prior.y-t*(boots[0].y-prior.y)
        const d = Math.hypot(x,y)
        const contactPose = between(frames.at(-1)!.pose,pose,t)
        apply(body,contactPose)
        // Replay just this step on a copy, stopping before post-impact flight.
        const impact = stepBall(ball,[runner],[passive],
          {start:before,end:boots,spent:new Set(),ankles},0,undefined,undefined,1,()=>true)
        events.push({ tick:tick-1, fraction:t, time:(tick-1+t)*DT, side:'Right', kind:c.kind,
          at, normal:{x:x/d,y:y/d}, incoming:c.incident.velocity, outgoing:impact.ball.velocity,
          speedAtImpact:c.speed, surfaceGap:gap(body,'Right',at), leftGap:gap(body,'Left',at) })
      }
      ball = step.ball
      if (enabled) yieldToBall(ankles,boots,ball)
      apply(body,pose)
    }
    // Fail closed if a loaded ankle needs an additional leg solve.
    // Never replay a contact using a different boot from the one on screen.
    const actual = boots[0]
    if (Math.hypot(actual.x-proposed.x,actual.y-proposed.y)>1e-8)
      throw Error('Unrepresented ankle displacement at '+tick)
    frames.push({tick, time:tick*DT, pose, proposed, actual, enabled, ball, free,
      leftGap:ball && gap(body,'Left',ball.position), rightGap:ball && gap(body,'Right',ball.position)})
    prior = proposed
  }
  return { mode,offset,events,frames }
}

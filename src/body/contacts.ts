// Presentation only. A match records one effective boot per player and the
// ball centre at each contact. It does not record an anatomical striking side.
import { playerIndex, TICK_HZ, type Frame } from '../types.ts'
import type { Boot, MatchEvent } from '../small-match/model.ts'
import { actions, footWidth, type Movements } from './movement.ts'
import { sampleBoots, wrap, type Athlete } from './controller.ts'
import type { BallTarget } from './boots.ts'
import { oppositeBones } from './mirror.ts'
import { sole } from './rig.ts'

// Handling shares the touch record with boot impacts, including a keeper's throw.
export function footImpact(e: MatchEvent) {
  return e.handling == null && (e.kind === 'strike' || e.kind === 'touch')
}

type Snapshot = Frame & { boots?: Boot[] }
export type Impacts = {
  events: readonly MatchEvent[]
  radius: number
  // Absolute tick for continuous idle animation. Events remain strip-local.
  firstTick?: number
}
export type MatchPose = Athlete & {
  contact?: { foot: number, weight: number, ball: BallTarget }
  support?: { weight: number, heading: number }[]
  swingTurn?: number
  brace?: number
  guard?: number
  spread?: number
  gaze?: number
}

// Reflect the one fitted right-foot action in the bind pose's sagittal plane.
// Swap both the joint rotations and the corresponding IK samples.
export function leftFooted(m: Movements): Movements {
  const { bones, width, tracks } = m
  const { samples, count } = tracks.Kick
  const reflected = samples.slice()
  const opposite = oppositeBones(bones)
  for (let f = 0; f < count * width; f += width) {
    reflected[f] *= -1
    for (const [j,k] of opposite.entries()) {
      const from = f + 3 + 4*k, to = f + 3 + 4*j
      reflected.set(samples.subarray(from, from + 4), to)
      reflected[to+1] *= -1
      reflected[to+2] *= -1
    }
    const end = f + width
    for (const side of [0,1]) {
      const from = end - (1+side)*footWidth, to = end - (2-side)*footWidth
      reflected.set(samples.subarray(from, from + footWidth), to)
      // Lateral ankle, heel, toe, support and yaw.
      for (const j of [0,3,6,10,12]) reflected[to+j] *= -1
    }
  }
  return { ...m, tracks: { ...tracks, Kick: { ...tracks.Kick, samples: reflected } } }
}

function smooth(x: number) {
  const t = Math.max(0, Math.min(1,x))
  return t*t*(3-2*t)
}

// A recorded plant is a gait hint. Anchor the middle of each moving step in
// pitch coordinates so a direct seek gets the same pose as forward playback.
const transferTicks = .19*TICK_HZ
const halfStance = .115, stepLift = .041
type Step = {
  foot: number, x: number, y: number, heading: number
  first: number, last: number, reach: number
}

const toeRadius = .058, bootHeight = .13, plantWidth = .155

// A rounded forefoot from ankle to front studs. How far back would this
// footprint have to move to leave room for a ball or the striking toe?
function retreat(x: number, y: number, heading: number, radius: number) {
  const c = Math.cos(heading), s = Math.sin(heading)
  const ahead = x*c+y*s, side = y*c-x*s, r = radius+toeRadius
  if (ahead<=0 || Math.abs(side)>=r) return 0
  return Math.max(0,Math.min(.14,sole[2][2]+Math.sqrt(r*r-side*side)-ahead))
}

function footprints(id: string, frames: Snapshot[], radius: number) {
  let i = 0
  const path = frames.map(frame => {
    i = playerIndex(frame,id,i)
    const player = frame.players[i]
    return { player, moving:(player?.speed ?? 0)>=.25, plant:frame.boots?.[i]?.plant }
  })
  const at: Step[] = []
  for (let start=0; start<path.length; start++) {
    const { plant, moving } = path[start]
    if (!plant || !moving) continue
    // Bridge a brief brake and restart on the same foot. Longer pauses
    // belong to idle, which may span an entire buffered replay section.
    let end = start
    for (let j=start+1; j-end<=Math.ceil(2*transferTicks) && path[j]?.plant===plant; j++) {
      if (path[j].moving) end = j
    }
    if (end>start && end-start<1.65*TICK_HZ) {
      const middle = (start+end)/2
      const a = path[Math.floor(middle)].player, b = path[Math.ceil(middle)].player
      const heading = a.facing + .5*wrap(b.facing-a.facing)
      const speed = ((a.speed ?? 0)+(b.speed ?? 0))/2
      // Shorten the loaded part of a running step before the leg straightens.
      const reach = .4-.18*smooth((speed-1.48)/1.52)
      const span = Math.min((end-start+1)/2,reach*TICK_HZ/Math.max(.1,speed))
      const step = { foot:plant<0 ? 0 : 1, first:middle-span, last:middle+span, heading, reach,
        x:(a.x+b.x)/2-plant*halfStance*Math.sin(heading),
        y:(a.y+b.y)/2+plant*halfStance*Math.cos(heading) }
      // A support inferred from cadence can land on a passing ball even
      // when no touch occurred. Shorten that step and leave two centimetres
      // of room while the foot rolls down into the delayed landing.
      let back = 0
      for (let j=start; j<=end; j++) {
        const ball = frames[j].ball
        const blocked = ball.z<bootHeight ? retreat(ball.x-step.x,ball.y-step.y,heading,radius+.02) : 0
        if (blocked>0) {
          back = Math.max(back,blocked)
          if (j<=middle) step.first = Math.max(step.first,j+transferTicks/2)
          else step.last = Math.min(step.last,j-transferTicks/2)
        }
        at[j] = step
      }
      step.x -= back*Math.cos(heading)
      step.y -= back*Math.sin(heading)
    }
    start = end
  }
  return (tick: number, foot: number) => {
    const i = Math.round(tick)
    for (let d=0; d<=Math.ceil(transferTicks); d++) {
      if (at[i-d]?.foot===foot) return at[i-d]
      if (at[i+d]?.foot===foot) return at[i+d]
    }
  }
}

function supportWeight(p: MatchPose, step: Step, tick: number) {
  const outside = Math.max(step.first-tick,tick-step.last)
  const lateral = step.foot ? halfStance : -halfStance
  const distance = Math.hypot(step.x-p.x+lateral*Math.sin(p.facing),step.y-p.y-lateral*Math.cos(p.facing))
  const turn = Math.abs(wrap(step.heading-p.facing))
  const active = smooth((1-p.weights.Idle)/.16)*(1-(p.spread ?? 0))
  return active*smooth(1-outside/transferTicks)*smooth(1-(distance-step.reach)/.575)*smooth((1.6-turn)/.9)
}

// Lift while travelling between poses. The sole settles at either endpoint.
function lift(weight: number) {
  return Math.sqrt(Math.max(0,weight*(1-weight)))
}

const burstGap = .09 // seconds between impulses that can belong to one touch

function sequence(id: string, frames: Snapshot[], impacts: Impacts) {
  const keys = impacts.events.flatMap(e => {
    if (e.player !== id || !footImpact(e)) return []
    const t = e.time * TICK_HZ
    const i = Math.floor(t), frame = frames[i], next = frames[i+1] ?? frame
    if (!frame) return []
    const n = frame.players.findIndex(p => p.id === id)
    const p = frame.players[n], boot = frame.boots?.[n]
    if (!p || !boot) return []
    const j = next.players.findIndex(q => q.id === id)
    const other = next.boots?.[j] ?? boot
    const q = next.players[j] ?? p
    const lerp = (a: number,b: number) => a + (t-i)*(b-a)
    const facing = p.facing + (t-i)*wrap(q.facing-p.facing)
    const rootX = lerp(p.x,q.x), rootY = lerp(p.y,q.y)
    // Reject impossible observations (including cuts across a restart).
    // The pose may not tow a runner across the field to meet an event.
    if (Math.hypot(rootX-e.position.x,rootY-e.position.y)>.8) return []
    const dx = e.position.x-lerp(boot.x,other.x), dy = e.position.y-lerp(boot.y,other.y)
    const angle = Math.atan2(dy,dx)
    const lateral = dy*Math.cos(facing)-dx*Math.sin(facing)
    // A runner cannot swap feet during the last step into a fast touch.
    // At walking pace allow the nearer foot to collect a ball beside or
    // behind the toes, even when the recorder reports a different plant.
    const approach = frames[Math.max(0,i-Math.round(.15*TICK_HZ))].players.find(q=>q.id===id)
    const running = Math.max(p.speed ?? 0,approach?.speed ?? 0)>2.9
    const ahead = dx*Math.cos(facing)+dy*Math.sin(facing)>0
    const usePlant = e.kind==='strike' || running || (ahead && Math.abs(lateral)<.08)
    const left = boot.plant && usePlant ? boot.plant>0 : lateral<0
    const swing = e.kind === 'strike' ? lerp(boot.swing,other.swing) : 0
    const plant = boot.plant ? {rootX,rootY,facing,start:e.time,end:e.time,back:0} : undefined
    const drive = Math.min(1,swing/12) // relative to a full 12 m/s strike
    return [{ time:e.time, centre:e.position, left, swing, drive, plant,
      height:lerp(frame.ball.z,next.ball.z), x:Math.cos(angle), y:Math.sin(angle),
      rootX, rootY, facing, speed:lerp(p.speed ?? 0,q.speed ?? 0) }]
  })
  // Several impulses can describe one continuous challenge. Keep the same
  // reaching foot across that burst, giving a prepared swing priority.
  for (let i=keys.length-2; i>=0; i--) {
    if (!keys[i].swing && keys[i+1].time-keys[i].time<burstGap) keys[i].left = keys[i+1].left
  }
  let first = keys[0]
  for (let i=1; i<keys.length; i++) {
    const k = keys[i], prior = keys[i-1], base = prior.plant
    if (!k.swing && k.time-prior.time<burstGap) k.left = prior.left
    // The plant flag can flip between impulses just milliseconds apart.
    // Let the same support finish releasing through that boundary.
    if (!k.plant && base && k.left===prior.left && k.time-base.end<burstGap) {
      k.plant = base
      continue
    }
    // A trap, deflections and a pass can share a step. Check the overall
    // travel and turn, keeping a centred plant in reach at both ends.
    if (base && k.plant && k.left===prior.left && k.time-prior.time<.23 &&
        Math.hypot(k.rootX-first.rootX,k.rootY-first.rootY)<.66 && Math.abs(wrap(k.facing-first.facing))<2.1) {
      base.rootX = (k.rootX+first.rootX)/2
      base.rootY = (k.rootY+first.rootY)/2
      base.facing = first.facing + wrap(k.facing-first.facing)/2
      base.end = k.time
      k.plant = base
    } else first = k
  }

  for (let i=keys.length-2; i>=0; i--) {
    const k = keys[i], next = keys[i+1]
    if (!k.plant && next.plant && k.left===next.left && next.plant.start-k.time<burstGap) k.plant = next.plant
  }
  // Multiple impulses from a single stroke must not rewind the upper
  // body. Ease through the underlying gait between separate strokes.
  const strokes: { key: typeof keys[number], start: number, end: number }[] = []
  for (const key of keys) {
    if (!key.swing) continue
    const prior = strokes.at(-1)
    if (prior && prior.key.left===key.left && key.time-prior.key.time<.24) continue
    const start = prior ? (prior.key.time+key.time)/2 : -Infinity
    if (prior) prior.end = start
    strokes.push({key,start,end:Infinity})
  }
  type Plant = NonNullable<typeof keys[number]['plant']>
  const transfers: { a:Plant, b:Plant, start:number, end:number }[] = []
  for (const [i,k] of keys.entries()) {
    const a = k.plant
    if (!a) continue
    // Choose one clear spot for the entire support. Re-solving its position
    // at each impulse would tow a planted foot along with the moving ball.
    if (k.height<bootHeight) {
      const side = k.left ? plantWidth : -plantWidth
      const x = k.centre.x-a.rootX+side*Math.sin(a.facing)
      const y = k.centre.y-a.rootY-side*Math.cos(a.facing)
      const toe = impacts.radius+toeRadius
      a.back = Math.max(a.back,retreat(x,y,a.facing,impacts.radius),
        retreat(x-k.x*toe,y-k.y*toe,a.facing,toeRadius))
    }
    const next = keys[i+1], b = next?.plant
    if (!b || a===b || k.left!==next.left || k.swing || next.swing || next.time-k.time>=burstGap) continue
    // One sustained challenge may outrun a single plant. Give the other
    // foot time to step even if two impulses are only milliseconds apart.
    const middle = (next.time+k.time)/2
    const start = Math.max(middle-.08,(a.start+a.end)/2)
    const end = Math.min(middle+.08,(b.start+b.end)/2)
    if (end>start) transfers.push({a,b,start,end})
  }
  return {keys,strokes,transfers}
}

// Steer only the unweighted part of a stride round the opposite leg.
// A grounded sole and the contact target keep their original positions.
function separateFeet(p: MatchPose, originalStep: boolean) {
  const a = p.boots[0].ankle, b = p.boots[1].ankle
  const c = Math.cos(p.facing), s = Math.sin(p.facing)
  const ahead = (b.x-a.x)*c+(b.y-a.y)*s
  const width = (b.y-a.y)*c-(b.x-a.x)*s
  const load = Math.max(p.support?.[0]?.weight ?? 0,p.support?.[1]?.weight ?? 0)
  const stance = .20, limit = .14
  const room = Math.max(0,stance-width)*smooth((.48-Math.abs(ahead))/.22)*smooth(load/.18)
  if (!room) return
  // When the ankles cross by more than a stance width, start releasing
  // the lateral correction higher up. Otherwise a landing can remove
  // the entire 14 cm offset in one frame and snap the knee straight.
  const crossing = smooth((-width-stance)/limit)
  const height = .012+.013*Math.max(crossing,p.contact?.weight ?? 0)
  // Heel lift can precede weight transfer. When the other boot is already
  // in the air let it clear the supporting leg. Keep the original clearance
  // through low crossovers and when a touch fixes the reaching boot.
  const freedom = (i:number) => {
    const other = 1-i
    // Use the full gap from ordinary step lift to shoe height. Shorter
    // ramps can defer the lateral jump to the very next display frame.
    const air = (p.boots[other].clearance-stepLift)/(bootHeight-stepLift)
    const swing = originalStep ? 0 : Math.max(0,Math.min(1,air))*(1-(p.support?.[other]?.weight ?? 0))
    const touch = Math.max(p.contact?.weight ?? 0,p.weights.Kick)
    const support = (p.support?.[i]?.weight ?? 0)*swing*(1-touch)
    return smooth((p.boots[i].clearance-.003)/height)*(1-support)
      *(p.contact?.foot===i ? 1-p.contact.weight : 1)
  }
  const left = freedom(0), right = freedom(1)
  const offset = Math.min(limit,room/Math.max(1,left+right))
  a.x += left*offset*s
  a.y -= left*offset*c
  b.x -= right*offset*s
  b.y += right*offset*c

  // When the ankles cannot pass side by side, let the leading heel
  // clear the planted toe. Lifting straight up can clip the shin.
  if (room<=limit) return
  const front = ahead>0 ? 1 : 0, lead = Math.abs(ahead)
  const gap = Math.hypot(width+offset*(left+right),Math.max(0,lead-sole[2][2]))
  const boot = p.boots[front], h = boot.clearance
  // Start the arc once the lead exceeds the heel's half-width.
  const passing = smooth((lead-sole[1][0])/toeRadius)
  const rise = passing*Math.max(0,.10-h)*smooth((h-.003)/stepLift)
    *smooth((room-limit)/halfStance)*smooth((stance-gap)/limit)
    *smooth(1-p.boots[1-front].clearance/.015)*(1-(p.contact?.weight ?? 0))
  boot.clearance += rise
  boot.ankle.x += rise*c
  boot.ankle.y += rise*s
}

export function contacts(id: string, frames: Snapshot[], impacts: Impacts) {
  const stepAt = footprints(id,frames,impacts.radius)
  const {keys,strokes,transfers} = sequence(id,frames,impacts)
  type Key = typeof keys[number]
  // Sample by absolute replay time. A seek, reverse step or dropped display
  // frame never starts an action or changes how long it takes.
  return (time: number, p: MatchPose, right: Movements, left: Movements, originalStep = false) => {
    p.support = p.contact = undefined
    p.swingTurn = undefined
    let previous: Key | undefined, next: Key | undefined
    for (const k of keys) {
      if (k.time > time+.4) break
      if (k.time < time-.4) continue
      if (k.time <= time) previous = k
      else next ??= k
    }
    const stroke = strokes.find(s=>time>=s.start && time<s.end && Math.abs(time-s.key.time)<.4)
    if (stroke) {
      const strike = stroke.key
      const dt = time-strike.time
      // Anchor the fitted strike at sample 68. A quick approach shortens
      // the wind-up, while a softer pass uses less of the captured backswing.
      const drive = strike.drive
      const tempo = .86 + .55*drive + .055*Math.min(4,strike.speed)
      const phase = dt*tempo
      p.kick = 68/right.tracks.Kick.hz + phase
      const blend = smooth(Math.min(time-stroke.start,stroke.end-time)/.12)
      // The fitted kick has a long backswing. Fade that motion into the
      // running stride below half speed, keeping the original driven kick.
      const effort = (.35+.65*drive)*smooth(2*drive)**2
      const weight = effort*smooth((dt+.32)/.2)*smooth((.39-dt)/.25)*blend
      p.swingTurn = (strike.left ? 1 : -1)*weight*Math.tanh((phase+.05)*7)
      for (const action of actions) p.weights[action] *= 1-weight
      p.weights.Kick = weight
    }
    p.boots = sampleBoots(stroke?.key.left ? left : right,p,false)
    // Separate the feet of the idle base before applying the actual contact
    // and support targets. Each foot unweights in turn, never both at once.
    if (p.spread) {
      const c = Math.cos(p.facing), s = Math.sin(p.facing)
      for (const [i,foot] of p.boots.entries()) {
        const step = smooth(2*p.spread-i)
        const spread = (i ? -.106 : .106)*step*p.weights.Idle
        foot.clearance += .026*4*step*(1-step)*p.weights.Idle
        for (const joint of [foot.ankle,foot.heel,foot.toe]) {
          joint.x += spread*s
          joint.y -= spread*c
        }
      }
    }
    // Repeated passive impulses on the same face of the boot describe one
    // contact. Interpolate the two observations in the runner's frame, so
    // the correction doesn't disappear halfway between samples.
    if (previous && next && !previous.swing && !next.swing && previous.left===next.left &&
        !!previous.plant===!!next.plant && next.time-previous.time<burstGap && previous.x*next.x+previous.y*next.y>.8) {
      const a = previous, b = next, t = (time-a.time)/(b.time-a.time)
      const mix = (u: number,v: number)=>u+t*(v-u)
      const x = mix(a.x,b.x), y = mix(a.y,b.y), length = Math.hypot(x,y)
      const centre = { x:p.x+mix(a.centre.x-a.rootX,b.centre.x-b.rootX),
        y:p.y+mix(a.centre.y-a.rootY,b.centre.y-b.rootY) }
      previous = {...a, time, centre, x:x/length, y:y/length, rootX:p.x, rootY:p.y, height:mix(a.height,b.height)}
      next = undefined
    }
    // Crossfade closely spaced targets instead of snapping to the nearest.
    const window = .21, release = .175
    let fraction = previous ? 0 : 1
    if (previous && next) {
      const start = Math.max(previous.time,next.time-window)
      const end = Math.min(next.time,previous.time+window)
      fraction = start < end ? smooth((time-start)/(end-start)) : Number(time>start)
    }
    const tick = time*TICK_HZ
    const shift = transfers.find(q=>time>=q.start && time<=q.end)
    for (const [i,foot] of p.boots.entries()) {
      const { x, y } = foot.ankle, low = foot.clearance
      let load = 0, heading = 0, free = 0
      for (const k of [previous,next]) {
        if (!k) continue
        const share = k===previous ? 1-fraction : fraction
        const dt = time-k.time
        if (!share || Math.abs(dt)>=window) continue
        const dx = p.x-k.rootX, dy = p.y-k.rootY
        const distance = Math.hypot(dx,dy)
        const c = Math.cos(k.facing), s = Math.sin(k.facing)
        if (k.left === (i===0)) {
          // Swing is a ground speed. During the contact half of the blend,
          // subtract the runner's forward travel before adding the arc to
          // the moving root. Passive contacts follow the runner throughout.
          const advance = dx*c+dy*s
          const relative = k.swing ? dt*k.swing-advance*smooth(1-2*Math.abs(dt)/release) : 0
          // A light tap releases into the stride. Never steer the boot
          // with the path of the outgoing ball.
          const arc = dt<0 ? .50 : .25
          const travel = arc*Math.tanh(relative/arc)*(dt>0 ? k.drive**2 : 1)
          const bx = k.centre.x+dx+c*travel, by = k.centre.y+dy+s*travel
          const offset = impacts.radius+toeRadius
          const w = share*smooth(1-Math.abs(dt)/release)*smooth((.95-distance)/.32)
          free += w
          // Present the part of the shoe facing the incoming ball. A side
          // touch can arrive behind the forefoot.
          const along = (foot.toe.x-foot.heel.x)*k.x + (foot.toe.y-foot.heel.y)*k.y
          const heel = smooth(.5-along/.1)
          foot.ankle.x += w * (bx-k.x*offset-foot.toe.x+heel*(foot.toe.x-foot.heel.x))
          foot.ankle.y += w * (by-k.y*offset-foot.toe.y+heel*(foot.toe.y-foot.heel.y))
          foot.clearance += w*(.04+k.height-low)
          if (w>.5) {
            p.contact = { foot:i, weight:smooth(2*w-1),
              ball:{x:bx,y:by,height:k.height+impacts.radius,radius:impacts.radius,nx:k.x,ny:k.y} }
          }
        } else if (k.plant) {
          // Transfer load only while the plant is inside the runner's
          // reach. Lift into and out of the step instead of sliding a stud.
          let {rootX,rootY,start,end,facing,back} = k.plant
          if (shift && (k.plant===shift.a || k.plant===shift.b)) {
            const {a,b} = shift
            const t = smooth((time-shift.start)/(shift.end-shift.start))
            rootX = a.rootX+(b.rootX-a.rootX)*t
            rootY = a.rootY+(b.rootY-a.rootY)*t
            facing = a.facing+wrap(b.facing-a.facing)*t
            back = a.back+(b.back-a.back)*t
            start = a.start
            end = b.end
            foot.clearance += share*.12*lift(t)
          }
          const fromPlant = Math.hypot(p.x-rootX,p.y-rootY)
          // Step back and out to make room beside a cross-body touch.
          const side = (k.left ? 1 : -1)*(plantWidth+Math.min(.175,2*back))
          // Begin the approach while running in. Keep the moving target
          // within reach until the foot can settle at the fixed spot.
          const w = share*smooth((window-Math.max(start-time,time-end))/.14)*smooth((1.26-fromPlant)/.92)
          if (fromPlant>.38) {
            const move = (fromPlant-.38)/fromPlant
            rootX += move*(p.x-rootX)
            rootY += move*(p.y-rootY)
          }
          foot.ankle.x += w * (rootX-side*Math.sin(facing)-x-back*Math.cos(facing))
          foot.ankle.y += w * (rootY+side*Math.cos(facing)-y-back*Math.sin(facing))
          if (w>0) {
            load += w
            heading += w*wrap(facing-heading)/load
          }
        } else {
          // No support recorded at contact. Keep the airborne clip instead
          // of pulling the other boot forward onto its next footprint.
          free += share*smooth(1-Math.abs(dt)/release)
        }
      }
      foot.clearance += .035*lift(free)+.06*lift(load)-load*low
      // The ordinary stride only influences weight left by an action.
      const step = stepAt(tick,i)
      const available = 1-load-free
      if (step && available>0) {
        const weight = supportWeight(p,step,tick)
        const w = weight*available
        if (w>0) {
          foot.ankle.x += w*(step.x-x)
          foot.ankle.y += w*(step.y-y)
          foot.clearance += stepLift*lift(weight)*available-w*low
          load += w
          heading += w*wrap(step.heading-heading)/load
        }
      }
      if (load>0) {
        p.support ??= []
        p.support[i] = { weight:load, heading }
      }
    }
    if (p.support) separateFeet(p,originalStep)
    return !!stroke?.key.left
  }
}

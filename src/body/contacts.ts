// Presentation only. A match records one effective boot per player and the
// ball centre at each contact. It does not record an anatomical striking side.
import { TICK_HZ, type Frame } from '../types.ts'
import type { Boot, MatchEvent } from '../small-match/model.ts'
import { actions, footWidth, type Movements } from './movement.ts'
import { sampleBoots, wrap, type Athlete } from './controller.ts'
import type { BallTarget } from './boots.ts'

type Snapshot = Frame & { boots?: Boot[] }
export type Impacts = { events: readonly MatchEvent[], radius: number }
export type MatchPose = Athlete & {
  contact?: { foot: number, weight: number, ball: BallTarget }
  support?: { foot: number, weight: number, heading: number }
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
  const opposite = bones.map(name => bones.indexOf(name.replace(/^Left|^Right/, s => s === 'Left' ? 'Right' : 'Left')))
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

export function contacts(id: string, frames: Snapshot[], impacts: Impacts) {
  const keys = impacts.events.flatMap(e => {
    if (e.player !== id || (e.kind !== 'strike' && e.kind !== 'touch')) return []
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
    const left = boot.plant && (e.kind === 'strike' || Math.abs(lateral)<.08) ? boot.plant > 0 : lateral < 0
    const swing = e.kind === 'strike' ? lerp(boot.swing,other.swing) : 0
    const plant = boot.plant ? {rootX,rootY,facing,start:e.time,end:e.time} : undefined
    return [{ time:e.time, centre:e.position, left, swing, plant,
      height:lerp(frame.ball.z,next.ball.z), x:Math.cos(angle), y:Math.sin(angle),
      rootX, rootY, facing, speed:lerp(p.speed ?? 0,q.speed ?? 0) }]
  })
  // Several impulses can describe one continuous challenge. Keep the same
  // reaching foot across that burst, giving a prepared swing priority.
  for (let i=keys.length-2; i>=0; i--) {
    if (!keys[i].swing && keys[i+1].time-keys[i].time<.09) keys[i].left = keys[i+1].left
  }
  for (let i=1; i<keys.length; i++) {
    const k = keys[i], prior = keys[i-1], base = prior.plant
    if (!k.swing && k.time-prior.time<.09) k.left = prior.left
    // A receive followed immediately by a pass can share one plant.
    if (base && k.plant && k.left===prior.left && k.time-base.start<.24 &&
        Math.hypot(k.rootX-base.rootX,k.rootY-base.rootY)<.16 && Math.abs(wrap(k.facing-base.facing))<.48) {
      base.end = k.time
      k.plant = base
    }
  }

  type Key = typeof keys[number]
  // Sample by absolute replay time. A seek, reverse step or dropped display
  // frame never starts an action or changes how long it takes.
  return (time: number, p: MatchPose, right: Movements, left: Movements) => {
    p.support = p.contact = undefined
    p.swingTurn = undefined
    let previous: Key | undefined, next: Key | undefined, strike: Key | undefined
    for (const k of keys) {
      if (k.time > time+.4) break
      if (k.time < time-.4) continue
      if (k.swing && (!strike || Math.abs(time-k.time) < Math.abs(time-strike.time))) strike = k
      if (k.time <= time) previous = k
      else next ??= k
    }
    if (strike) {
      const dt = time-strike.time
      // Anchor the fitted strike at sample 68. A quick approach shortens
      // the wind-up, while a softer pass uses less of the captured backswing.
      const drive = Math.min(1,strike.swing/12)
      const tempo = .86 + .55*drive + .055*Math.min(4,strike.speed)
      const phase = dt*tempo
      p.kick = 68/right.tracks.Kick.hz + phase
      const weight = (.35+.65*drive)*smooth((dt+.32)/.2)*smooth((.39-dt)/.25)
      p.swingTurn = (strike.left ? 1 : -1)*weight*Math.tanh((phase+.05)*7)
      for (const action of actions) p.weights[action] *= 1-weight
      p.weights.Kick = weight
    }
    p.boots = sampleBoots(strike?.left ? left : right,p,false)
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
    // Crossfade closely spaced targets instead of snapping to the nearest.
    const window = .21
    if (!previous && !next) return false
    let fraction = previous ? 0 : 1
    if (previous && next) {
      const start = Math.max(previous.time,next.time-window)
      const end = Math.min(next.time,previous.time+window)
      fraction = start < end ? smooth((time-start)/(end-start)) : Number(time>start)
    }
    for (const [i,foot] of p.boots.entries()) {
      const { x, y } = foot.ankle, low = foot.clearance
      let load = 0, heading = 0
      for (const k of [previous,next]) {
        if (!k) continue
        const share = k===previous ? 1-fraction : fraction
        const dt = time-k.time
        if (!share || Math.abs(dt)>=window) continue
        const dx = p.x-k.rootX, dy = p.y-k.rootY
        const distance = Math.hypot(dx,dy)
        const c = Math.cos(k.facing), s = Math.sin(k.facing)
        if (k.left === (i===0)) {
          // Keep the swing in the runner's moving frame, including after
          // impact. It must never chase the outgoing ball.
          const arc = dt<0 ? .50 : .25
          const travel = arc*Math.tanh(dt*k.swing/arc)
          const bx = k.centre.x+dx+c*travel, by = k.centre.y+dy+s*travel
          const offset = impacts.radius+.058
          const w = share*smooth(1-Math.abs(dt)/.175)*smooth((.95-distance)/.32)
          foot.ankle.x += w * (bx-k.x*offset-foot.toe.x)
          foot.ankle.y += w * (by-k.y*offset-foot.toe.y)
          const lift = dt>0 ? smooth(1-dt/.065) : 1
          foot.clearance += w*lift*(.04+k.height-low)
          if (w>.5) {
            p.contact = { foot:i, weight:smooth(2*w-1),
              ball:{x:bx,y:by,height:k.height+impacts.radius,radius:impacts.radius,nx:k.x,ny:k.y} }
          }
        } else if (k.plant) {
          // Transfer load only while the plant is inside the runner's
          // reach. Lift into and out of the step instead of sliding a stud.
          const side = k.left ? .155 : -.155
          const {rootX,rootY,start,end,facing} = k.plant
          const fromPlant = Math.hypot(p.x-rootX,p.y-rootY)
          const w = share*smooth((window-Math.max(start-time,time-end))/.12)*smooth((.57-fromPlant)/.33)
          foot.ankle.x += w * (rootX-side*Math.sin(facing)-x)
          foot.ankle.y += w * (rootY+side*Math.cos(facing)-y)
          if (w>0) {
            load += w
            heading += w*wrap(facing-heading)/load
          }
        }
      }
      if (load>0) {
        foot.clearance += load*(.12*(1-load)-low)
        p.support = {foot:i,weight:load,heading}
      }
    }
    return !!strike?.left
  }
}

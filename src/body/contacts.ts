// Presentation only. A match records one effective boot per player and the
// ball centre at each contact. It does not record an anatomical striking side.
import { TICK_HZ, type Frame } from '../types.ts'
import type { Boot, MatchEvent } from '../small-match/model.ts'
import { actions, footWidth, type Movements } from './movement.ts'
import { sampleBoots, type Athlete } from './controller.ts'

type Snapshot = Frame & { boots?: Boot[] }
export type Impacts = { events: readonly MatchEvent[], radius: number }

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
    const dx = e.position.x-lerp(boot.x,other.x), dy = e.position.y-lerp(boot.y,other.y)
    const angle = Math.atan2(dy,dx)
    const lateral = dy*Math.cos(p.facing)-dx*Math.sin(p.facing)
    const left = boot.plant && (e.kind === 'strike' || Math.abs(lateral)<.08) ? boot.plant > 0 : lateral < 0
    const swing = e.kind === 'strike' ? Math.max(boot.swing,other.swing) : 0
    return [{ time:e.time, centre:e.position, left, swing, planted:!!boot.plant,
      height:lerp(frame.ball.z,next.ball.z), x:Math.cos(angle), y:Math.sin(angle),
      rootX:lerp(p.x,q.x), rootY:lerp(p.y,q.y), facing:p.facing, speed:p.speed ?? 0 }]
  })
  // Several impulses can describe one continuous challenge. Keep the same
  // reaching foot across that burst, giving a prepared swing priority.
  for (let i=keys.length-2; i>=0; i--) {
    if (!keys[i].swing && keys[i+1].time-keys[i].time<.09) keys[i].left = keys[i+1].left
  }
  for (let i=1; i<keys.length; i++) {
    if (!keys[i].swing && keys[i].time-keys[i-1].time<.09) keys[i].left = keys[i-1].left
  }

  type Key = typeof keys[number]
  // Sample by absolute replay time. A seek, reverse step or dropped display
  // frame never starts an action or changes how long it takes.
  return (time: number, p: Athlete, right: Movements, left: Movements) => {
    let previous: Key | undefined, next: Key | undefined, strike: Key | undefined
    for (const k of keys) {
      if (k.time > time+.34) break
      if (k.time < time-.34) continue
      if (k.swing && (!strike || Math.abs(time-k.time) < Math.abs(time-strike.time))) strike = k
      if (k.time <= time) previous = k
      else next ??= k
    }
    if (strike) {
      const dt = time-strike.time
      // The packed swing crosses the ball at sample 68 of the 120 Hz clip.
      p.kick = 68/right.tracks.Kick.hz + dt*1.3
      const drive = .3 + .7*Math.min(1, strike.swing/10)
      const weight = drive * smooth((dt+.29)/.16) * smooth((.34-dt)/.22)
      for (const action of actions) p.weights[action] *= 1-weight
      p.weights.Kick = weight
    }
    p.boots = sampleBoots(strike?.left ? left : right,p,false)
    // Crossfade closely spaced targets instead of snapping to the nearest.
    const window = .16
    if (!previous && !next) return false
    let fraction = previous ? 0 : 1
    if (previous && next) {
      const start = Math.max(previous.time,next.time-window)
      const end = Math.min(next.time,previous.time+window)
      fraction = start < end ? smooth((time-start)/(end-start)) : Number(time>start)
    }
    for (const [i,foot] of p.boots.entries()) {
      const { x, y } = foot.ankle, low = foot.clearance
      function reach(k: Key, share: number) {
        const dt = time-k.time
        if (!share || Math.abs(dt)>=window || Math.hypot(k.rootX-p.x,k.rootY-p.y)>1) return
        if (k.left === (i===0)) {
          // The forefoot sample lies just behind the toe. Follow through
          // along the approach direction, never along the outgoing ball.
          const travel = .27*Math.tanh(dt*k.swing/.27)
          const offset = travel - impacts.radius - (k.swing ? .057 : .047)
          const w = share*smooth(1-Math.abs(dt)/window)
          foot.ankle.x += w * (k.centre.x + k.x*offset - foot.toe.x)
          foot.ankle.y += w * (k.centre.y + k.y*offset - foot.toe.y)
          foot.clearance += w * (.045 + k.height - low)
        } else if (k.planted) {
          // Keep the support ankle over a fixed stance as the runner moves.
          const side = k.left ? .13 : -.13
          const w = share*smooth((1-Math.abs(dt)/Math.min(window,.32/Math.max(.1,k.speed)))*1.6)
          foot.ankle.x += w * (k.rootX - side*Math.sin(k.facing) - x)
          foot.ankle.y += w * (k.rootY + side*Math.cos(k.facing) - y)
          foot.clearance -= w*low
        }
      }
      if (previous) reach(previous,1-fraction)
      if (next) reach(next,fraction)
    }
    return !!strike?.left
  }
}

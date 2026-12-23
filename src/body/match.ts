// Match Lab renderer. The recorded snapshots remain authoritative.
// Integrate stride phase once per snapshot instead of once per display frame,
// so jumping to a tick produces the same pose as playing through it.
import { Group, MathUtils, Vector3, type Camera } from 'three'
import { TICK_HZ, type Frame, type Player } from '../types.ts'
import type { Belief, Boot, Intent } from '../small-match/model.ts'
import { contacts, leftFooted, type Impacts, type MatchPose } from './contacts.ts'
import { Animator, makeClips } from './animation.ts'
import { gait, initialWorld, sampleBoots, wrap } from './controller.ts'
import { ready } from './detail.ts'
import { Wardrobe, kits, type Colours, type Look } from './footballer.ts'
import { actions, loadMovements, type Movements } from './movement.ts'

type Observation = Frame & { intents?: Intent[], beliefs?: Pick<Belief,'self'|'gaze'|'ball'>[] }

// A keeper can set when facing nearby play. Ease out on the run, when
// turning away, or with the ball already at the feet.
function readiness(p: Player, speed: number, seen: Belief['ball']) {
  if (!seen) return 0
  const x = seen.x-p.x, y = seen.y-p.y, distance = Math.hypot(x,y)
  const ahead = x*Math.cos(p.facing)+y*Math.sin(p.facing)
  return MathUtils.smoothstep(ahead,.9,3)*(1-MathUtils.smoothstep(distance,10,21))
    *(1-MathUtils.smoothstep(speed,.35,2.7))
}

function strip(m: Movements, frames: Observation[], player: Player, loop: boolean) {
  const state = initialWorld(m).player
  let fx=0, fy=0, yaw=0
  let backward = 0, phase = player.number*.382, brace = 0, stance = 0, spread = 0
  const dt = 1/TICK_HZ
  const keys = frames.map((frame,i)=>{
    const n = frame.players.findIndex(p=>p.id===player.id)
    const p = frame.players[n]
    const next = frames[i+1]?.players.find(q=>q.id===p.id) ?? (loop ? player : p)
    const belief = frame.beliefs?.find(b=>b.self.id===p.id)
    const seen = belief?.ball && belief.ball.age<=.25 ? belief.ball : undefined
    const intent = frame.intents?.[n]
    state.facing = p.facing
    state.vx = (next.x-p.x)/dt
    state.vy = (next.y-p.y)/dt
    const turn = wrap(next.facing-p.facing)/dt
    state.turnRate += .42*(turn-state.turnRate)
    state.speed = p.speed ?? Math.hypot(state.vx,state.vy)
    // A player slowing into a challenge or preparing a pass opens their
    // stance. The intent alone is never a reason to play a contact.
    const braking = Math.max(0,Math.min(1,(state.speed-(next.speed ?? state.speed))/(9*dt)))
    const ready = intent && (intent.swing>0 || ['cover','press','receive'].includes(intent.action))
    const set = Math.max(braking,ready ? .88 : 0)*Math.max(0,1-state.speed/4)
    brace += (set-brace)*(set>brace ? .42 : .22)
    if (p.keeper) {
      const target = readiness(p,state.speed,seen)
      stance += (target-stance)*(target>stance ? .32 : .18)
      if (stance<.001) stance = 0
      // Two short steps widen the base. Keep time on the observation grid
      // so camera changes and reverse seeks reproduce the same foot lift.
      spread = MathUtils.clamp(spread+(stance>.5 ? 1 : -1)*dt/.4,0,1)
    }
    gait(m,state,true,dt)
    const forward = state.vx*Math.cos(p.facing)+state.vy*Math.sin(p.facing)
    // Keep the motor clock and support side. Blend direction on the
    // observation grid so neither a pivot nor a seek can flip a pose.
    // Retain some opposite swing to shorten the excursion of the
    // forward capture when used as a backpedal approximation.
    const retreat = .8*MathUtils.smoothstep(-forward / Math.max(.5, state.speed), .1, .85)
    backward += .42*(retreat-backward)
    if (backward<.001) backward = 0
    const cycles = state.cadence*dt*(forward<-.7*state.speed?-1:1)
    // Average impulses over the torso response time, including flight.
    const load = (frame as Frame & {boots?:Boot[]}).boots?.[n]?.load
    fx += .36*((load?.ax ?? 0)-fx)
    fy += .36*((load?.ay ?? 0)-fy)
    yaw += .36*((load?.yaw ?? 0)-yaw)
    const key = {phase,backward,fx,fy,yaw,cycles,speed:state.speed,turnRate:state.turnRate,weights:{...state.weights},
      brace,stance,spread,gaze:belief?.gaze,seen}
    phase += cycles
    return key
  })
  return {keys,total:phase-keys[0].phase}
}

type TeamKit = { outfield: Colours, keeper: Colours }
export type MatchKits = readonly [TeamKit, TeamKit]
export const skyAndRed: MatchKits = [
  {
    outfield: { shirt:'#75c7f2', shorts:'#ffffff', socks:'#83cff4', print:'#0b244a' },
    keeper: { shirt:'#f4b928', shorts:'#1a212c', socks:'#f4b928', print:'#101e3a' },
  },
  {
    outfield: { shirt:'#dc1731', shorts:'#c31831', socks:'#d4132d', print:'#ffffff' },
    keeper: kits.Keeper,
  },
]

function look(p: Player, colours?: MatchKits): Look {
  const index = p.team*3+p.number
  const team = colours?.[p.team]
  return {
    kit:p.keeper ? 'Keeper' : p.team ? 'Cobalt' : 'Amber', number:p.number,
    skin:index%5, hair:index%2?'Sweep':'Crop',
    colours:team ? (p.keeper ? team.keeper : team.outfield)
      : p.keeper && p.team ? {...kits.Keeper,shirt:'#ff5144',socks:'#e04437'} : undefined,
  }
}

export async function matchPlayers(colours?: MatchKits) {
  const [motion] = await Promise.all([loadMovements(),ready])
  const clips = makeClips(motion)
  const mirrored = leftFooted(motion)
  const [leftKick] = makeClips(mirrored,['Kick'])
  const wardrobe = new Wardrobe()
  const group = new Group()
  let firstTick = 0
  const eye = new Vector3()
  const pool = new Map<string,Animator>()
  const players = new Map<string,{actor:Animator,track:ReturnType<typeof strip>,state:MatchPose,hair:Look['hair'],reach?:ReturnType<typeof contacts>}>()

  function prepare(frames: Frame[], loop: boolean, impacts?: Impacts) {
    group.clear()
    firstTick = impacts?.firstTick ?? 0
    players.clear()
    for (const p of frames[0].players) {
      const appearance = look(p,colours)
      if (!pool.has(p.id)) pool.set(p.id,new Animator(wardrobe.player(appearance,'tactical'),clips,leftKick))
      const actor = pool.get(p.id)!
      wardrobe.dress(actor.mesh,appearance,'tactical')
      group.add(actor.mesh)
      const reach = impacts && contacts(p.id,frames,impacts)
      players.set(p.id,{actor,hair:appearance.hair,track:strip(motion,frames,p,loop),state:initialWorld(motion).player,reach})
    }
  }

  function update(frame: Frame & {boots?: Boot[]}, camera: Camera, height: number, fullDetail = false) {
    for (const [i,p] of frame.players.entries()) {
      const {actor,track,state,hair,reach} = players.get(p.id)!
      const time = frame.tick
      const {keys,total} = track
      const index = Math.floor(time)%keys.length
      const k = keys[index], next = keys[(index+1)%keys.length]
      const t = time%1
      const boot = frame.boots?.[i]
      for (const key of actions) state.weights[key] = k.weights[key]+t*(next.weights[key]-k.weights[key])
      // Match phase zero is the middle of left support. The captured stride
      // starts at heel strike, so advance by half the weighted stance time.
      const w = state.weights
      const middle = .295*(w.Walk+w.Idle)+.16*w.Jog+.105*w.Sprint+.18*(w.SideLeft+w.SideRight)
      state.retreat = undefined
      if (boot && (k.backward || next.backward)) {
        // Stretch time around both support centres without moving the
        // zeroes or changing step count. The phase stays monotonic.
        const reverse = middle-(boot.phase-.12*Math.sin(2*boot.phase))/(2*Math.PI)
        state.retreat = {weight:k.backward+t*(next.backward-k.backward),phase:reverse-Math.floor(reverse)}
      }
      const phase = boot ? boot.phase/(2*Math.PI)+middle
        : k.phase+Math.floor(time/keys.length)*total+k.cycles*t
      Object.assign(state,{x:p.x,y:p.y,facing:p.facing,speed:p.speed??k.speed,
        guard:k.stance+t*(next.stance-k.stance),
        spread:k.spread+t*(next.spread-k.spread),
        brace:k.brace+t*(next.brace-k.brace),turnRate:k.turnRate+t*(next.turnRate-k.turnRate),
        gaze:k.gaze===undefined ? undefined : k.gaze+t*wrap((next.gaze ?? k.gaze)-k.gaze),
        phase:phase-Math.floor(phase),idle:((time+firstTick)/TICK_HZ+p.number*.25)%motion.tracks.Idle.duration,
        cadence:k.cycles*TICK_HZ})
      const left = reach?.(time/TICK_HZ,state,motion,mirrored)
      if (!reach) state.boots = sampleBoots(motion,state,false)
      // Use the existing shared rig at every distance. Choose a mesh from its
      // projected size so zoom and player count never change the recorded pose.
      const proj = camera.projectionMatrix.elements
      const depth = proj[15] ? 1 : -eye.set(p.x,.9,p.y).applyMatrix4(camera.matrixWorldInverse).z
      const pixels = .9 * height * proj[5] / Math.max(.01, depth)
      const detail = fullDetail || pixels > 165 ? 'close' : pixels > 42 ? 'middle' : 'tactical'
      actor.mesh.geometry = wardrobe.shape(hair,detail)
      // Only the scripted preview has no perception layer. A match uses
      // the player's own recorded bearing or their last fresh observation.
      const load=boot?.load
      actor.pose(load ? {...state,load:{...load,ax:k.fx+t*(next.fx-k.fx),
        ay:k.fy+t*(next.fy-k.fy),yaw:k.yaw+t*(next.yaw-k.yaw)}} : state,reach ? k.seen : frame.ball,left)
    }
  }
  return {group,prepare,update}
}

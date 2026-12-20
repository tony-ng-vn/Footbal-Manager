import type { SkinnedMesh } from 'three'
import { matchPlayers } from '../../src/body/match.ts'
import { broadcast } from '../../src/match-view/camera.ts'
import { displayRadius } from '../../src/match-view/stage.ts'
import { Playback } from '../../src/playback.ts'
import { possession } from '../../src/possession.ts'
import { DT, RADIUS } from '../../src/physics/types.ts'
import { TICK_HZ, type Frame } from '../../src/types.ts'
import { sample, type observe } from './observe.ts'
import { gaps } from './surface.ts'

type Trace = ReturnType<typeof observe>
type Trial = { frames: Frame[], touches: { time: number, player: string, action: string }[] }

// The 2v1 player uses the original interpolation and touch log. No boot
// phase, support or intermediate ball path is synthesised for this source.
function trialAt({ frames }: Trial) {
  const clock = new Playback(possession,0,(_,tick) => frames[tick])
  return (time: number) => {
    const tick = Math.max(0,Math.min(frames.length-1,time*TICK_HZ))
    clock.restart(possession,0,frames.length-1)
    clock.step(Math.floor(tick))
    clock.setPaused(false)
    clock.advance((tick%1)*1000/TICK_HZ)
    return clock.interpolated()
  }
}

// Reuse one squad. Set the camera and detail exactly as for the broadcast
// adapter. Mesh queries are offline and excluded from per-player timings.
export async function inspector() {
  const cast = await matchPlayers()
  return (record: Trace | Trial, reach = true) => {
    const trial = 'touches' in record
    const frames = trial ? record.frames : record.replay.frames
    const at = trial ? trialAt(record) : sample(record.replay)
    const events = trial ? record.touches.map((e,index) => ({ ...e, index, kind: e.action })) : record.impacts
    const camera = broadcast(frames, 1280/800)
    cast.prepare(frames, false, trial || !reach ? undefined : { events: record.replay.events, radius: displayRadius })
    const order = frames[0].players.map(p => p.id)
    function measure(time: number, player: string, clearance?: number) {
      const pose = at(time)
      cast.update(pose,camera(pose.tick),800)
      const mesh = cast.group.children[order.indexOf(player)] as SkinnedMesh
      const both = gaps(mesh,pose.ball,clearance)
      return { physical: Math.min(...both.map(b => b.physical)), visible: Math.min(...both.map(b => b.visible)) }
    }

    function contact(e: typeof events[number]) {
      const z = 'contact' in e && e.contact ? e.contact.z-RADIUS : undefined
      return { ...measure(e.time,e.player,z), time:e.time, player:e.player, index:e.index, kind:e.kind }
    }
    const samples = events.map(contact)
    for (let i = events.length-1; i >= 0; i--) {
      if (JSON.stringify(samples[i]) !== JSON.stringify(contact(events[i]))) {
        throw new Error('Reverse seek changed the gaps at event ' + events[i].index)
      }
    }
    // Clip the search at neighbouring events for the same player. A single
    // apparent hit may not stand in for multiple bounces or a sustained press.
    const contacts = samples.map((s,i) => {
      const start = samples.slice(0,i).findLast(e => e.player===s.player)?.time ?? -Infinity
      const end = samples.slice(i+1).find(e => e.player===s.player)?.time ?? Infinity
      let lag: number | null = s.visible <= 0 ? 0 : null
      for (let j = 1; lag === null && j*DT <= .15; j++) {
        for (const dt of [-j*DT,j*DT]) {
          const t = s.time + dt
          if (t < 0 || t > frames.at(-1)!.tick/TICK_HZ || t <= (start+s.time)/2 || t >= (end+s.time)/2) continue
          if (measure(t,s.player).visible <= 0) { lag = dt; break }
        }
      }
      return { ...s, lag }
    })
    let closestMiss = Infinity, physicalMiss = Infinity, missSamples = 0
    if (!trial && !events.length) {
      const limit = frames.at(-1)!.tick/TICK_HZ
      for (let i = 0; i*DT <= limit; i++) {
        const time = i*DT
        for (const player of order) {
          const { visible,physical } = measure(time,player)
          closestMiss = Math.min(closestMiss,visible)
          physicalMiss = Math.min(physicalMiss,physical)
          missSamples++
        }
      }
    }
    return { radii:{ physical:RADIUS,display:displayRadius },
      contacts, closestMiss:missSamples ? closestMiss : null,
      physicalMiss:missSamples ? physicalMiss : null,missSamples }
  }
}

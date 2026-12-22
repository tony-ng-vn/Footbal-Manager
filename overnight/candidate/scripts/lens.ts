import { PerspectiveCamera, Vector3 } from 'three'
import { TICK_HZ as hz, type Frame } from '../../../src/types.ts'
import { displayRadius } from '../../../src/match-view/stage.ts'
import { follow } from '../integration/screen.ts'
import { distance } from '../integration/passage.ts'
import type { Lab } from './record.ts'
import type { Chapter } from './cues.ts'

type Point = { x: number, y: number }
export function subjects(lab: Lab, c: Chapter) {
  const frame = lab.replay.frames[Math.floor(c.focus.at)]
  const p = frame.players.find(p => p.id === c.player)!
  const rival = c.passage?.defender ?? frame.players.filter(q => q.team !== p.team)
    .sort((a,b) => distance(p,a)-distance(p,b))[0].id
  return { player:c.player, rival }
}

// Reuse Watch's side of the contest. Only the camera sees these framing
// bounds. Its track depends on recorded time, never seek or playback order.
export function lens(lab: Lab, c: Chapter, focus: string, width: number, height: number, angle: 'follow'|'close'|'high') {
  const { replay, reel, config } = lab
  const { player, rival } = subjects(lab,c)
  const aspect = width / height
  const side = follow(replay.frames,config,aspect,reel.cuts,player,c.passage)
  const heading = side(c.focus.at).getWorldDirection(new Vector3())
  const back = new Vector3(-heading.x,0,-heading.z).normalize()
  const elevation = angle === 'high' ? .69 : angle === 'close' ? .22 : .31
  back.multiplyScalar(Math.sqrt(1-elevation*elevation))
  back.y = elevation
  const right = new Vector3(back.z,0,-back.x).normalize()
  const up = new Vector3().crossVectors(back,right)
  const camera = new PerspectiveCamera(29,aspect,.2,320)
  const tan = Math.tan(camera.fov * Math.PI/360)
  const limitX = tan * aspect * Math.max(.60, 1-116/width)
  const limitY = tan * Math.max(.56, 1-124/height)
  const ids = new Set([player,rival,focus])
  const bodies = (f: Frame) => f.players.filter(p => ids.has(p.id))
  const raw = replay.frames.map(f => {
    const points: Point[] = [f.ball,...bodies(f)]
    const middle = (axis:'x'|'y') => {
      const values = points.map(p=>p[axis])
      return (Math.min(...values)+Math.max(...values))/2
    }
    return new Vector3(middle('x'),.87,middle('y'))
  })
  const n = Math.round(.35 * hz)
  const keys = raw.map((_,i) => {
    // Use a symmetric filter within this uninterrupted shot. A switch of
    // possession does not reset a camera or move any footballer.
    let weight = 0
    const center = new Vector3()
    for (let k=Math.max(0,i-n);k<=Math.min(i+n,replay.end);k++) {
      const w=(n+1-Math.abs(i-k))**2
      center.addScaledVector(raw[k],w)
      weight+=w
    }
    center.divideScalar(weight)
    let range = angle === 'high' ? 17 : angle === 'close' ? 6.7 : 8.6
    function include(p: Point,y: number) {
      const d = new Vector3(p.x,y,p.y).sub(center)
      const fit = Math.max(Math.abs(d.dot(right))/limitX,Math.abs(d.dot(up))/limitY)
      range = Math.max(range,d.dot(back)+fit+.45)
    }
    const f = replay.frames[i]
    for (const p of bodies(f)) {
      include(p,0)
      include(p,2.12)
    }
    include(f.ball,f.ball.z+displayRadius)
    return { center, range }
  })
  // Ease out before a pass spreads the subjects, ease back after it arrives.
  // The rate limit also prevents one bad frame from forcing a snap zoom.
  const dolly = keys.map(k=>k.range)
  for (let i=1; i<dolly.length; i++) dolly[i]=Math.max(dolly[i],dolly[i-1]-.26)
  for (let i=dolly.length-2; i>=0; i--) dolly[i]=Math.max(dolly[i],dolly[i+1]-.26)
  const center = new Vector3()
  return (at: number) => {
    const i = Math.floor(at), j = Math.min(i+1,replay.end), t=at-i
    center.lerpVectors(keys[i].center,keys[j].center,t)
    camera.position.copy(center).addScaledVector(back,dolly[i]+t*(dolly[j]-dolly[i]))
    camera.lookAt(center)
    camera.updateMatrixWorld()
    return camera
  }
}

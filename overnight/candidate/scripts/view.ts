import { Quaternion, Vector3 } from 'three'
import { matchPlayers, skyAndRed } from '../../../src/body/match.ts'
import { Archive } from '../../../src/eleven/recording.ts'
import { ballOrientation } from '../../../src/eleven-view/ball.ts'
import { fullPitch } from '../../../src/match-view/ground.ts'
import { displayRadius, stage } from '../../../src/match-view/stage.ts'
import { lens } from './lens.ts'
import type { Chapter } from './cues.ts'
import type { Lab } from './record.ts'

// This is the same turn packet, cast, recorded contact adapter and display
// ball as Watch. Keep them alive while changing perspective and situation.
export function orientation(lab: Lab) {
  const { turns, frames } = lab.replay
  const archive = new Archive()
  archive.append({ first:0,count:frames.length,turns,poses:new Float32Array(),decisions:new Float32Array(),
    ages:new Uint8Array(),rows:new Int32Array(),reasons:[],events:[],hits:[],changes:[] })
  const read = ballOrientation(archive)
  return (at:number, q = new Quaternion()) => read(at,q)
}

export async function pitch(canvas: HTMLCanvasElement, lab: Lab) {
  if (!canvas.getContext('webgl2',{ antialias:true, alpha:false }))
    throw new Error('A WebGL 2 browser is needed for this match.')
  const cast = await matchPlayers(skyAndRed)
  const { renderer,world,ball } = stage(canvas,{ ...fullPitch,...lab.config.pitch },cast.group)
  ball.name = 'Match ball'
  const spin = orientation(lab)
  cast.prepare(lab.replay.frames,false,{ events:lab.replay.events,radius:displayRadius })
  let track: ReturnType<typeof lens>, last='', w=0, h=0
  return (at: number, chapter: Chapter, id: string, angle: 'follow'|'close'|'high') => {
    const width=canvas.clientWidth, height=canvas.clientHeight
    if (!width || !height) return
    if (w!==width || h!==height) {
      w=width
      h=height
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(1_200_000/(w*h))))
      renderer.setSize(w,h,false)
      last=''
    }
    const key = [chapter.focus.at,chapter.player,id,angle].join('/')
    if (key!==last) {
      track=lens(lab,chapter,id,w,h,angle)
      last=key
    }
    const pose=lab.reel.pose(at), camera=track(at)
    cast.update(pose,camera,h)
    ball.position.set(pose.ball.x,pose.ball.z+displayRadius,pose.ball.y)
    spin(at,ball.quaternion)
    renderer.render(world,camera)
    const p=pose.players.find(p=>p.id===id)!
    const q=new Vector3(p.x,2.04,p.y).project(camera)
    return { x:(q.x+1)*w/2,y:(1-q.y)*h/2 }
  }
}

import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import type { Action } from '../../src/body/movement.ts'
import { smooth } from '../../src/body/surface.ts'

type Raw = { joints:Record<string,number[][]>, legLength:number }
export type Landmarks = Record<string,Vector3>
export type Gait = 'Walk'|'Jog'|'Sprint'
export const forward = (a: Action): a is Gait => a==='Walk'||a==='Jog'||a==='Sprint'

// CMU trial, first and last source frame (before startup trim), phase offset.
// Each cycle starts on the left plant. For the two faster trials we cut on R.
const cycles: Record<Gait,[string,number,number,number]> = {
  Walk:['16_47',128,261,0], Jog:['16_36',36,130,.5], Sprint:['143_01',31,74,.5],
}

export function capture(name: Exclude<Action,'Idle'>, leg: number) {
  const [id,start,end,offset] = forward(name) ? cycles[name] :
    name==='Kick' ? ['10_01',534,678,0] as const : ['83_55',330,550,0] as const
  const dir = forward(name) ? 'locomotion' : 'mocap'
  const raw: Raw = JSON.parse(readFileSync(`artifacts/${dir}/${id}.json`,'utf8'))
  const at = (key: string, i: number) => new Vector3().fromArray(raw.joints[key][i]).multiplyScalar(leg/raw.legLength)
  const hips = (i: number) => at('lThigh',i).lerp(at('rThigh',i),.5)
  const up = new Vector3(0,1,0)
  // Resolve the oblique kick in the direction of the swing, not the run-up.
  const heading = forward(name) ? hips(end).sub(hips(start)) : name==='Kick' ?
    at('rFoot',605).sub(at('rFoot',588)) : at('lThigh',start).sub(at('rThigh',start)).cross(up)
  const angle = -Math.atan2(heading.x,heading.z)
  const origin = hips(start)
  const heights = ['lFoot','rFoot'].flatMap(k=>raw.joints[k].slice(30).map(v=>v[1]*leg/raw.legLength)).sort((a,b)=>a-b)
  const percentile = .02*(heights.length-1)
  origin.y = heights[Math.floor(percentile)]*(1-percentile%1)+heights[Math.ceil(percentile)]*(percentile%1)-.09
  const pairs = [['leftEye','rightEye'],...['Thigh','Shin','Foot','Toe','Shldr','ForeArm','Hand'].map(k=>['l'+k,'r'+k])]
  const mirror: Record<string,string> = {neck:'neck',root:'root'}
  for (const [a,b] of pairs) { mirror[a]=b; mirror[b]=a }

  // Remove horizontal travel, preserve sway and vertical motion. Smooth with
  // a symmetric kernel so the fitted contact does not lag behind the capture.
  const tracks: Record<string,Vector3[]> = {}
  const count = end-start
  for (const key in mirror) {
    const samples = Array.from({length:count+5},(_,j)=>{
      const i = start+j-2
      if (key==='root') return hips(i).sub(origin).applyAxisAngle(up,angle).setZ(0)
      return at(key,i).sub(hips(i)).applyAxisAngle(up,angle)
    })
    if (key==='root') {
      const center = samples.slice(2,count+2).reduce((sum,p)=>sum+p.x,0)/count
      for (const p of samples) p.x -= center
    }
    const filtered = tracks[key] = Array.from({length:count+1},(_,i)=>{
      const p = new Vector3()
      for (const [k,w] of [1,4,6,4,1].entries()) p.addScaledVector(samples[i+k],w/16)
      return p
    })
    if (name!=='Kick') {
      const mismatch = filtered[count].clone().sub(filtered[0])
      filtered.forEach((p,i)=>p.addScaledVector(mismatch,.5-smooth(i/count)))
    }
  }
  function sample(key: string, t: number) {
    const frame = count*t
    return tracks[key][Math.floor(frame)].clone().lerp(tracks[key][Math.ceil(frame)],frame%1)
  }
  return (t: number) => {
    const pose: Landmarks = {}
    for (const key in mirror) {
      if (forward(name)) {
        // Average paired steps to retain the arm timing without persistent lean.
        const other = sample(mirror[key],(t+offset+.5)%1)
        other.x *= -1
        pose[key] = sample(key,(t+offset)%1).lerp(other,.45)
      } else if (name==='Kick') pose[key] = sample(key,t)
      else {
        // Lead and trailing steps have different durations in the recording.
        const mid = (454-start)/count
        pose[key] = sample(key,t<.5 ? t*2*mid : mid+(t*2-1)*(1-mid))
      }
    }
    return pose
  }
}

import { jointNames } from './rig.ts'

type Point = [number, number, number]
type Hit = {elapsed:number, side:string, support:string[], velocity:Point}
export type Sample = {
  time: number
  joints: Record<string, Point>
  contacts: { left?: boolean, right?: boolean }
  ball?: Point
  centerOfMass?: Point
  plants?: string[]
  hits?: Hit[]
  anatomicalX?: boolean
  confidence?: string
  visibility?: Record<string,number>
  recording?: string
}

// Never fill missing observations or hold an endpoint outside its source interval.
export function frameAt(times: ArrayLike<number>, t: number) {
  if (!times.length || t < times[0] || t > times[times.length-1]) return -1
  let lo = 0, hi = times.length
  while (lo+1 < hi) {
    const mid = (lo+hi) >>> 1
    if (times[mid] <= t) lo = mid
    else hi = mid
  }
  return lo
}

const names = new Map(jointNames.map(n => [n.toLowerCase(),n]))
names.set('pelvis','Hips')
for (const side of ['Left','Right']) {
  for (const [from,to] of Object.entries({hip:'UpLeg',knee:'Leg',ankle:'Foot',elbow:'ForeArm',wrist:'Hand'})) {
    names.set(side.toLowerCase()+from,side+to)
  }
}

function point(value: unknown): Point | undefined {
  if (value == null) return
  if (Array.isArray(value) && value.length===3 && value.every(Number.isFinite)) return value as Point
  throw Error('Expected a position in [x,y,z] metres or null.')
}

export function parseMotion(input: unknown): Sample[] {
  const data = input as {
    frames?: unknown
    names?: unknown
    space?: string
    source?: {name?: string}
    inferred?: {frames?: unknown, confidence?: string}
    coordinates?: string
    simulated?: {hits?: Hit[], ballCentre?: {time:number, position:unknown}[]}
  }
  const fit = data?.inferred
  const capture = data?.space === 'inferred hip-relative metres, camera right/up/toward viewer'
  const frames = fit ? fit.frames : data?.frames
  const balls = new Map<number,Point|undefined>()
  if (fit) for (const {time,position} of data.simulated?.ballCentre ?? []) {
    if (!Number.isFinite(time) || balls.has(time)) throw Error('Invalid simulated ball time.')
    balls.set(time,point(position))
  }
  const labels = data?.names
  if (capture && (!Array.isArray(labels) || new Set(labels).size!==labels.length ||
    !labels.every(name=>jointNames.includes(name)))) throw Error('Invalid capture joint names.')
  if (!Array.isArray(frames) || !frames.length) throw Error('Expected a nonempty frames array.')
  let prior = -1, found = false
  const result = frames.map(row => {
    const {joints,contacts,ball,centerOfMass} = row
    const time = capture ? row.t : row.time
    if (!Number.isFinite(time) || time<0 || time<=prior) throw Error('Frame times must increase in seconds.')
    prior = time
    const f: Sample = {time, joints:{}, contacts:{}}
    if (capture && Array.isArray(labels)) {
      // Image-space ball circles and ankle-height heuristics have no world coordinates.
      f.recording = String(data.source?.name ?? 'Capture')
      f.visibility = {}
      if (joints===null) return f
      if (!Array.isArray(joints) || joints.length!==labels.length ||
          !Array.isArray(row.visibility) || row.visibility.length!==labels.length) {
        throw Error('Capture positions and visibility must match the joint names.')
      }
      for (const [i,name] of labels.entries()) {
        const p = point(joints[i])
        if (!p) continue
        const v = row.visibility[i]
        if (!Number.isFinite(v) || v<0 || v>1) throw Error('Invalid joint visibility.')
        f.visibility[name] = v
        f.joints[name] = p
        found = true
      }
      return f
    }
    if (fit) {
      f.ball = balls.get(time)
      f.anatomicalX = data.coordinates?.includes('+X anatomical left at neutral')
      f.confidence = String(fit.confidence ?? 'Uncalibrated depth')
      f.plants = Array.isArray(row.plants) ? row.plants.filter((s:unknown)=>s==='Left'||s==='Right') : []
    } else {
      f.ball = point(ball)
      f.centerOfMass = point(centerOfMass)
    }
    for (const [key, value] of Object.entries(joints ?? {})) {
      const joint = names.get(key.replace(/[_ -]/g,'').toLowerCase())
      if (!joint) continue
      const p = point(value)
      if (!p) continue
      if (f.joints[joint]) throw Error('Duplicate joint: '+joint)
      f.joints[joint] = p
      found = true
    }
    if (!fit) for (const side of ['left','right'] as const) {
      if (typeof contacts?.[side]==='boolean') f.contacts[side] = contacts[side]
    }
    return f
  })
  if (!found) throw Error('No recognized joints. See the movement lab format.')
  // A sub-frame event belongs to the first sample at or after its elapsed time.
  if (fit) for (const hit of data.simulated?.hits ?? []) {
    const side = (s:string) => s==='Left' || s==='Right'
    if (!side(hit.side) || !Array.isArray(hit.support) || !hit.support.every(side) || !point(hit.velocity)) {
      throw Error('Expected simulated strike support and velocity. Use the corrected A export.')
    }
    const sample = result.find(f=>f.time>=result[0].time+hit.elapsed)
    if (!Number.isFinite(hit.elapsed) || hit.elapsed<0 || !sample) throw Error('Invalid strike time.')
    sample.hits ??= []
    sample.hits.push(hit)
  }
  return result
}

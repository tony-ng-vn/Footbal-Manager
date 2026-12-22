// Fit CMU recordings to the match skeleton without removing the lean, hip
// tilt, arm swing or foot roll of the person who was recorded.
// Subject 102 is the uncleaned copy of 78.
// node research/natural/bake.ts <folder of .bvh files> <output prefix>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Quaternion, Vector3 } from 'three'
import { createSkeleton, jointNames, parents, rest, sides, bend } from '../../src/body/rig.ts'
import { soleHeight } from '../../src/body/boots.ts'

type Node = { name: string, parent: number, offset: Vector3, channels: string[] }
function parse(text: string) {
  const [head, tail] = text.split(/MOTION/)
  const nodes: Node[] = [], stack: number[] = []
  let current = -1
  for (const line of head.split('\n').map(l => l.trim())) {
    const w = line.split(/\s+/)
    if (w[0] === 'ROOT' || w[0] === 'JOINT' || w[0] === 'End') {
      nodes.push({ name: w[0] === 'End' ? nodes[current].name + 'End' : w[1], parent: current, offset: new Vector3(), channels: [] })
    } else if (w[0] === '{') { stack.push(current); current = nodes.length - 1 }
    else if (w[0] === '}') current = stack.pop()!
    else if (w[0] === 'OFFSET') nodes[nodes.length - 1].offset.set(+w[1], +w[2], +w[3])
    else if (w[0] === 'CHANNELS') nodes[nodes.length - 1].channels = w.slice(2)
  }
  const lines = tail.trim().split('\n')
  const dt = +lines[1].split(':')[1]
  return { nodes, dt, frames: lines.slice(2).map(l => l.trim().split(/\s+/).map(Number)) }
}
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
const axes: Record<string, Vector3> = { X, Y, Z }
type World = Record<string, { p: Vector3, q: Quaternion }>
function pose(nodes: Node[], values: number[]): World {
  const out: { p: Vector3, q: Quaternion }[] = []
  const named: World = {}
  let c = 0
  for (const n of nodes) {
    const local = new Quaternion(), move = n.offset.clone()
    for (const ch of n.channels) {
      const v = values[c++]
      if (ch.endsWith('position')) move[ch[0].toLowerCase() as 'x'] = v
      else local.multiply(new Quaternion().setFromAxisAngle(axes[ch[0]], v * Math.PI / 180))
    }
    const up = n.parent < 0 ? undefined : out[n.parent]
    const w = up ? { p: move.applyQuaternion(up.q).add(up.p), q: up.q.clone().multiply(local) } : { p: move, q: local }
    out.push(w)
    named[n.name] = w
  }
  return named
}
const at = (k: string) => new Vector3(...rest[k])
const between = (a: string, b: string) => at(b).sub(at(a))
const thigh = between('LeftUpLeg', 'LeftLeg').length(), calf = between('LeftLeg', 'LeftFoot').length()
const { joints } = createSkeleton()

const [folder, prefix] = process.argv.slice(2)
const hz = 60
const names: string[] = [], meta: { name: string, start: number, count: number }[] = []
const values: number[] = []
let total = 0
for (const file of readdirSync(folder).filter(f => f.endsWith('.bvh') && !f.startsWith('102_')).sort()) {
  const { nodes, dt, frames } = parse(readFileSync(folder + '/' + file, 'utf8'))
  const step = Math.max(1, Math.round(1 / (hz * dt)))
  const len = (k: string) => nodes.find(n => n.name === k)!.offset.length()
  const scale = (thigh + calf) / (len('lShin') + len('lFoot'))
  const restDir = (k: string) => nodes.find(n => n.name === k)!.offset.clone().normalize()
  // Rest pose of the recording has the arms out. Ours hang.
  const armFix: Record<string, Quaternion> = {}
  for (const [side, k] of [['Left', 'l'], ['Right', 'r']] as const) {
    armFix[side + 'Arm'] = new Quaternion().setFromUnitVectors(between(side + 'Arm', side + 'ForeArm').normalize(), restDir(k + 'ForeArm'))
    armFix[side + 'ForeArm'] = new Quaternion().setFromUnitVectors(between(side + 'ForeArm', side + 'Hand').normalize(), restDir(k + 'Hand'))
  }
  const picked: { root: Vector3, q: Record<string, Quaternion> }[] = []
  for (let f = Math.round(.3 / dt); f < frames.length; f += step) {
    const w = pose(nodes, frames[f])
    const q: Record<string, Quaternion> = {}
    q.Hips = w.hip.q.clone()
    q.Spine = w.abdomen.q.clone()
    q.Spine1 = w.abdomen.q.clone().slerp(w.chest.q, .55)
    q.Spine2 = w.chest.q.clone()
    q.Neck = w.neck.q.clone()
    q.Head = w.head.q.clone()
    const middle = w.lThigh.p.clone().lerp(w.rThigh.p, .5).multiplyScalar(scale)
    const root = middle.clone()
    for (const [side, k] of [['Left', 'l'], ['Right', 'r']] as const) {
      q[side + 'Shoulder'] = w[k + 'Collar'].q.clone()
      q[side + 'Arm'] = w[k + 'Shldr'].q.clone().multiply(armFix[side + 'Arm'])
      q[side + 'ForeArm'] = w[k + 'ForeArm'].q.clone().multiply(armFix[side + 'ForeArm'])
      q[side + 'Hand'] = q[side + 'ForeArm'].clone().slerp(w[k + 'Hand'].q.clone().multiply(armFix[side + 'ForeArm']), .6)
      // Keep the recorded leg directions and the length ratio between them.
      const hip = between('Hips', side + 'UpLeg').applyQuaternion(q.Hips)
      const ankle = w[k + 'Foot'].p.clone().sub(w[k + 'Thigh'].p).multiplyScalar(scale)
      const knee = w[k + 'Shin'].p.clone().sub(w[k + 'Thigh'].p).multiplyScalar(scale)
      const reach = Math.min(ankle.length(), thigh + calf - .001)
      const axis = ankle.clone().normalize()
      // Stable knee plane: the front of the shin settles nearly straight legs.
      const pole = knee.clone().addScaledVector(axis, -knee.dot(axis))
      const front = Z.clone().applyQuaternion(w[k + 'Thigh'].q)
      pole.addScaledVector(front.addScaledVector(axis, -front.dot(axis)), .06)
      const kp = bend(new Vector3(), axis, reach, thigh, calf, pole)
      const aim = (from: string, to: string, d: Vector3, twist: Quaternion) => {
        const base = between(from, to).normalize().applyQuaternion(twist)
        return new Quaternion().setFromUnitVectors(base, d.clone().normalize()).multiply(twist)
      }
      q[side + 'UpLeg'] = aim(side + 'UpLeg', side + 'Leg', kp, w[k + 'Thigh'].q)
      q[side + 'Leg'] = aim(side + 'Leg', side + 'Foot', axis.clone().multiplyScalar(reach).sub(kp), w[k + 'Shin'].q)
      q[side + 'Foot'] = w[k + 'Foot'].q.clone()
      q[side + 'ToeBase'] = w[k + 'Foot'].q.clone()
      void hip
    }
    picked.push({ root, q })
  }
  // Put the soles on the grass, then let the toes flatten while the heel lifts.
  function load(p: typeof picked[number]) {
    joints.Hips.position.copy(p.root)
    for (const k of jointNames) {
      const local = p.q[k].clone()
      if (parents[k]) local.premultiply(p.q[parents[k]].clone().invert())
      joints[k].quaternion.copy(local)
    }
    joints.Hips.updateMatrixWorld(true)
  }
  const low: number[] = []
  for (const p of picked) {
    load(p)
    low.push(Math.min(...sides.map(s => soleHeight(s, joints[s + 'Foot'], joints[s + 'ToeBase']))))
  }
  const floor = low.slice().sort((a, b) => a - b)[Math.floor(low.length * .12)]
  const rows: number[][] = [], marks: number[][] = []
  const previous: Record<string, Quaternion> = {}
  for (const p of picked) {
    p.root.y -= floor
    for (const side of sides) {
      const forward = Z.clone().applyQuaternion(p.q[side + 'Foot'])
      const pitch = Math.asin(Math.max(-1, Math.min(1, -forward.y)))
      load(p)
      const ball = joints[side + 'ToeBase'].matrixWorld.elements[13]
      const near = Math.max(0, Math.min(1, (.13 - ball) / .07))
      if (pitch > 0) {
        const side3 = X.clone().applyQuaternion(p.q[side + 'Foot'])
        p.q[side + 'ToeBase'].premultiply(new Quaternion().setFromAxisAngle(side3, -Math.min(.85, pitch) * near))
      }
    }
    load(p)
    marks.push(['Head', 'LeftLeg', 'RightLeg'].flatMap(k => joints[k].matrixWorld.elements.slice(12, 15)))
    const row = [p.root.x, p.root.y, p.root.z]
    for (const k of jointNames) {
      const local = p.q[k].clone()
      if (parents[k]) local.premultiply(p.q[parents[k]].clone().invert())
      if (previous[k] && previous[k].dot(local) < 0) local.set(-local.x, -local.y, -local.z, -local.w)
      previous[k] = local
      row.push(local.x, local.y, local.z, local.w)
    }
    rows.push(row)
  }
  // The whole body jumps for a frame where the markers were lost. Cut there.
  const lost = marks.map((m, i) => i > 0 && i < marks.length - 1 && [0, 3, 6].filter(o =>
    hz * hz * Math.hypot(...[0, 1, 2].map(e => marks[i + 1][o + e] - 2 * m[o + e] + marks[i - 1][o + e])) > 300).length > 1)
  let from = 0
  for (let i = 0; i <= rows.length; i++) {
    if (i < rows.length && !lost[i]) continue
    const part = rows.slice(from ? from + 2 : 0, i === rows.length ? i : i - 1)
    from = i
    if (part.length < 30) continue
    meta.push({ name: file.slice(0, -4), start: total, count: part.length })
    total += part.length
    for (const [k, row] of part.entries()) {
      const sum = row.map(() => 0)
      for (let j = -3; j <= 3; j++) {
        const w = Math.exp(-.5 * (j / 1.3) ** 2), other = part[Math.max(0, Math.min(part.length - 1, k + j))]
        other.forEach((x, e) => { sum[e] += w * x })
        if (j === 3) { const all = [-3, -2, -1, 0, 1, 2, 3].reduce((a, j) => a + Math.exp(-.5 * (j / 1.3) ** 2), 0); for (const e of [0, 1, 2]) sum[e] /= all }
      }
      for (let e = 3; e < sum.length; e += 4) {
        const l = Math.hypot(sum[e], sum[e + 1], sum[e + 2], sum[e + 3])
        for (let j = 0; j < 4; j++) sum[e + j] /= l
      }
      values.push(...sum)
    }
  }
  names.push(file)
}
if (!values.every(Number.isFinite)) throw Error('Invalid sample')
writeFileSync(prefix + '.json', JSON.stringify({ hz, joints: jointNames, width: 3 + 4 * jointNames.length, clips: meta }))
writeFileSync(prefix + '.bin', Buffer.from(Float32Array.from(values).buffer))
console.log(names.length, 'clips', total, 'frames', (total / hz / 60).toFixed(1), 'min', (values.length * 4 / 1e6).toFixed(1), 'MB')

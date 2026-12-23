import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const dir = 'artifacts/trial/'
const source = readFileSync('assets/footballer/bake.ts', 'utf8')
  .split('function bake()')[0]
  .replace("'./capture.ts'", "'../../assets/footballer/capture.ts'")
writeFileSync(dir + 'fit.ts', source + 'export {upper,legs,boot,thigh,calf,parents,jointNames}')
const { upper, legs, boot, thigh, calf, parents, jointNames } =
  await import('../../artifacts/trial/fit.ts')
import { Vector3 } from 'three'
const out = {}
for (const file of readdirSync(dir).filter((f) => /^16_.*json$/.test(f))) {
  const { joints: j, legLength, times } = JSON.parse(readFileSync(dir + file))
  const scale = (thigh + calf) / legLength,
    n = times.length - 1
  const at = (k, i) => new Vector3(...j[k][Math.max(25, Math.min(i, n))]).multiplyScalar(scale)
  const hips = (i) => at('lThigh', i).lerp(at('rThigh', i), 0.5)
  const floor = ['lFoot', 'rFoot']
    .flatMap((k) => j[k].slice(25).map((v) => v[1] * scale))
    .sort((a, b) => a - b)[Math.floor(0.04 * n)]
  const up = new Vector3(0, 1, 0),
    clip = (out[file.slice(0, 5)] = [])
  let h = 0
  for (let i = 28; i <= n; i += 2) {
    const p = hips(i),
      d = hips(i + 16)
        .sub(hips(i - 16))
        .setY(0)
    if (d.length() > 0.17 || !clip.length) h = Math.atan2(d.x, d.z)
    const m = { root: new Vector3(0, p.y - floor + 0.09, 0) }
    for (const k in j) m[k] = at(k, i).sub(p).applyAxisAngle(up, -h)
    const q = upper('Idle', m)
    const root = m.root.clone()
    root.y = 0.9 + 0.85 * (root.y - 0.9)
    legs(root, q, (side, s) => {
      const k = s === 1 ? 'l' : 'r',
        f = m[k + 'Foot'],
        t = m[k + 'Toe'].clone().sub(f)
      const roll = Math.max(-0.32, Math.min(0.98, Math.atan2(-t.y, t.z) - 0.34))
      const lift = Math.max(0, f.y + m.root.y - 0.11 - 0.09 * Math.max(0, roll))
      return boot(
        q,
        side,
        f.x,
        f.z,
        lift,
        Math.max(-0.55, Math.min(0.55, Math.atan2(t.x, t.z))),
        roll,
        Math.max(0, 1 - lift / 0.05),
        m[k + 'Shin'].clone().sub(f.clone().multiplyScalar(0.5)).normalize(),
      )
    })
    const pose = [
      ...root.toArray(),
      ...jointNames.flatMap((k) =>
        parents[k] ? q[parents[k]].clone().invert().multiply(q[k]).toArray() : q[k].toArray(),
      ),
    ]
    if (!pose.every(Number.isFinite)) throw Error(file)
    clip.push({ x: p.x, z: p.z, h, pose: pose.map((x) => +x.toFixed(5)) })
  }
  console.log(
    file,
    clip.length,
    clip
      .filter((_, i) => i % 15 === 0)
      .map(({ x, z, h }) => [x.toFixed(1), z.toFixed(1), Math.round(h * 57)].join('/'))
      .join(' '),
  )
}
writeFileSync(dir + 'clips.json', JSON.stringify(out))
// Expose the existing private solver only inside the ignored experiment build.
const animation = readFileSync('src/body/animation.ts', 'utf8')
writeFileSync(
  dir + 'ik.ts',
  "import {Bone,Vector3,Quaternion} from 'three'\nimport {bend,type Side} from '../../src/body/rig.ts'\n" +
    animation.slice(animation.indexOf('const a = new Vector3'), animation.indexOf('// Signed angle')) +
    'export {reach}',
)

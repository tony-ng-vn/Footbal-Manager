// Optional. Requires the separate local motion trial and its converted assets.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SkinnedMesh } from 'three'
import { createSkeleton } from '../../../src/body/rig.ts'
const root = resolve(process.argv[2] ?? '../Footbal-Manager')
globalThis.fetch = async (url) =>
  new Response(readFileSync(root + (url.startsWith('/artifacts') ? '' : '/public') + url))
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx)
    if (url.endsWith('/trial/motion.ts'))
      r.source = String(r.source)
        .replace(
          'function search(p: State) {',
          'function search(p: State) {const beforeSearch=performance.now();',
        )
        .replace(
          '    return pick',
          '    globalThis.samples.push(performance.now()-beforeSearch); globalThis.size=pool.length; return pick',
        )
    return r
  },
})
const { build, controller } = await import(root + '/research/trial/motion.ts')
const { path, tape, recording } = await import(root + '/research/trial/path.ts')
await build()
const cues = tape('Continuous drill'),
  pts = path(cues, 0),
  r = recording(pts, cues)
for (let j = 0; j < 4; j++) {
  const mesh = new SkinnedMesh(),
    { joints, skeleton } = createSkeleton()
  mesh.add(joints.Hips)
  mesh.skeleton = skeleton
  globalThis.samples = []
  const pose = controller(mesh, 2)
  const t = performance.now()
  pts.forEach((p, i) => pose(p, i, r.balls[i]))
  const ms = performance.now() - t
  const s = globalThis.samples.sort((a, b) => a - b)
  if (!s.length) throw Error('no searches')
  console.log({
    ms,
    frames: pts.length,
    pool: globalThis.size,
    count: s.length,
    searchMs: s.reduce((a, b) => a + b),
    p95: s[Math.floor(s.length * 0.95)],
    max: s.at(-1),
  })
}

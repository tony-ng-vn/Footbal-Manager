// Instrument the reviewed source in ignored output. Never edit a local trial.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { checked, dir } from './prepare.mjs'
import assert from 'node:assert/strict'
import { SkinnedMesh, Quaternion, Vector3 } from 'three'
import { createSkeleton, jointNames } from '../../src/body/rig.ts'
import { parseMovements } from '../../src/body/movement.ts'

const ref = 'c69344accf7c7aed3f5560dfdc8fe79ef08c5d43'
const source = file => execFileSync('git', ['show', ref + ':' + file], { encoding: 'utf8' })
const clips = checked('artifacts/trial/clips.json', 'a072ad2690ca33b18c96d11d7e4ecb36ca0edd82e4658cc84a2e8b47c661d4a8')
const motion = source('research/trial/motion.ts')
  .replace('../../artifacts/trial/ik.ts', './ik.ts')
  .replace('async function build()', 'async function build(motion, raw)')
  .replace(/  const motion = await loadMovements\(\)[\s\S]*?\.json\(\)/, '')
  .replace('method: number)', 'method: number, trace)')
  .replace('    put(j, frame.pose', '    trace("source", frame, jump)\n    put(j, frame.pose')
  .replace('    if (tick)\n      mesh', '    trace("blend")\n    if (tick)\n      mesh')
  .replace('    mesh.updateMatrixWorld(true)', '    trace("limit")\n    mesh.updateMatrixWorld(true)')
  .replace('      reach(j, s, target', '      trace("lock", s, held[i], target.toArray(), v.distanceTo(target))\n      reach(j, s, target')
  .replace('    cursor +=', '    trace("solve")\n    cursor +=')
writeFileSync(dir + 'motion.ts', motion)
writeFileSync(dir + 'path.ts', source('research/trial/path.ts'))
const { build, controller } = await import('../../artifacts/motion-engine/motion.ts')
const { tape, path, recording } = await import('../../artifacts/motion-engine/path.ts')
const bytes = checked('public/motion/actions.bin', '487f0f8edeac780e084d9cbee33186f9f301765539ddfce1937a8079e57e6a08')
await build(parseMovements(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)), JSON.parse(clips))

const results = [], examples = []
for (const { mode, data, name } of JSON.parse(source('review/measurements/quality.json'))) {
  if (mode !== 'Matched trajectory') continue
  const cues = tape(name), points = path(cues, 0), { balls } = recording(points, cues)
  for (const method of [1, 2]) {
    const { joints, skeleton } = createSkeleton()
    const mesh = new SkinnedMesh()
    mesh.add(joints.Hips)
    mesh.bind(skeleton)
    const history = {}, frames = [], events = [], poses = []
    let row
    const run = controller(mesh, method, (stage, arg, flag, target, correction) => {
      if (stage === 'lock') {
        row.locks[arg] = { held: flag, target, correction }
        return
      }
      const source = stage === 'source'
      if (source) Object.assign(row, { clip: arg.id, sample: arg.i, jump: flag })
      const q = jointNames.map((key, i) => source
        ? new Quaternion().fromArray(arg.pose, 3 + 4*i).normalize() : joints[key].quaternion.clone())
      if (history[stage]) {
        row.degrees[stage] = q.map((v,i) => v.angleTo(history[stage][i])*180/Math.PI)
      }
      history[stage] = q
      if (stage === 'solve') {
        poses.push({ root: mesh.position.toArray(), yaw: mesh.rotation.y,
          hip: joints.Hips.position.toArray(), limit: history.limit.flatMap(v => v.toArray()), q: q.flatMap(v => v.toArray()) })
      }
    })
    for (const [tick, point] of points.entries()) {
      row = { tick, time: tick/60, locks: {}, degrees: {}, marker: cues[tick].event ?? null }
      run(point, tick, balls[tick])
      frames.push(row)
      if (!tick) continue
      const peak = Math.max(...row.degrees.solve), index = row.degrees.solve.indexOf(peak)
      events.push({ tick, joint: jointNames[index], peak, clip: row.clip, jump: row.jump,
        held: Object.keys(row.locks).filter(k => row.locks[k].held),
        stages: Object.values(row.degrees).map(d => d[index]) })
    }
    events.sort((a,b) => b.peak - a.peak)
    const top = events[0]
    const stats = {}
    for (const stage of Object.keys(row.degrees)) {
      const maxima = frames.slice(1).map(f => Math.max(...f.degrees[stage])).sort((a,b) => a-b)
      stats[stage] = { p95: maxima[Math.ceil(maxima.length*.95)-1], peak: maxima.at(-1) }
    }
    const label = (method === 1 ? 'B' : 'C') + ' ' + name
    console.log(label, top.tick, top.joint, top.stages.map(x => x.toFixed(2)).join(' '), data[method].snap.toFixed(2))
    assert.ok(Math.abs(top.peak - data[method].snap) < .01, label)
    results.push({ label, stats, worst: events.slice(0,5) })
    writeFileSync(dir + label + '.json', JSON.stringify({ jointNames, frames }))
    if (method === 2 && name !== 'Continuous drill') {
      for (const event of [top, events.find(e => e.tick === 60)]) {
        const start = Math.max(0, event.tick - 45)
        examples.push({ label, event, start, poses: poses.slice(start, event.tick + 46) })
      }
    }
  }
}
assert.equal(results.length, 28)
writeFileSync(dir + 'history.json', JSON.stringify(results, null, 2))
const worst = examples.filter((_,i) => !(i%2)).sort((a,b) => b.event.peak-a.event.peak).slice(0,5)
writeFileSync(dir + 'examples.json', JSON.stringify([...worst, examples[1], examples[3]]))

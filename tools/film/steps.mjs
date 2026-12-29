// Compare actual fitted ankle positions at 60 Hz. Both arms use the same
// worker-format packets. Run this separately from the quick interaction tests.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OrthographicCamera } from 'three'
import { matchPlayers, skyAndRed } from '../../src/body/match.ts'
import { soleHeight } from '../../src/body/boots.ts'
import { reference } from '../../src/eleven/match.ts'
import { Archive, record } from '../../src/eleven/recording.ts'
import { lookahead, playbackRows } from '../../src/eleven/playback.ts'
import { strip } from '../../src/eleven-view/presentation.ts'
import { TICK_HZ } from '../../src/types.ts'

const seed = Number(process.argv[2] ?? 83167)
assert([83167, 20261220].includes(seed), 'Use one of the two recorded seeds')
const fps = 60
const first = seed === 83167 ? 750 : 430
const last = seed === 83167 ? 1194 : 850
const config = reference(seed),
  archive = new Archive()
for (const packet of record(config, playbackRows(config, Math.ceil((first * TICK_HZ) / fps)))) {
  archive.append(packet)
  if (archive.end >= 30 * TICK_HZ - 1 + lookahead) break
}

// Only shirt lettering and local file delivery need browser stand-ins.
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) }
globalThis.fetch = async (url) => new Response(readFileSync(url instanceof URL ? url : 'public' + url))
const cast = await matchPlayers(skyAndRed)
const camera = new OrthographicCamera(-8, 8, 5, -5)
let current
function sample(tick, original) {
  if (!current || tick < current.block || tick >= current.limit) {
    current = strip(archive, config, tick)
    cast.prepare(current.frames, false, current.impacts)
  }
  const pose = current.reel.pose(tick - current.first)
  cast.update(pose, camera, 900, false, undefined, original)
  assert.equal(cast.group.children.length, 22)
  return cast.group.children.map((mesh, i) => {
    assert.equal(mesh.position.x, pose.players[i].x)
    assert.equal(mesh.position.z, pose.players[i].y)
    return ['Left', 'Right'].map((side) => {
      const foot = mesh.skeleton.getBoneByName('mixamorig' + side + 'Foot')
      const toe = mesh.skeleton.getBoneByName('mixamorig' + side + 'ToeBase')
      const mat = foot.matrixWorld.elements
      return [mat[12], mat[14], soleHeight(side, foot, toe)]
    })
  })
}

const distance = (p, q) => 100 * Math.hypot(p[0] - q[0], p[1] - q[1])
const steps = new Map()
const player = archive.roster.findIndex((p) => p.id === 'home-8')
const before = structuredClone(archive.events)
let contacts = 0
for (const e of before) {
  if (e.time > 29.95 || !['touch', 'strike'].includes(e.kind)) continue
  const slot = archive.roster.findIndex((p) => p.id === e.player)
  const at = e.time * TICK_HZ
  const initial = sample(at, true)[slot],
    updated = sample(at, false)[slot]
  for (const side of [0, 1])
    assert(distance(initial[side], updated[side]) < 1e-6, 'A contacting player moved at ' + e.time + ' s')
  contacts++
}
assert(contacts > 0)

// A near crossing is a tripwire, not a mesh intersection test.
const low = (pair) => pair.every((a) => a[2] < 0.035) && distance(...pair) < 10
let previous,
  close = 0
for (let k = first; k <= last; k++) {
  const poses = [true, false].map((old) => sample((k * TICK_HZ) / fps, old))
  for (const [i, pair] of poses[1].entries()) {
    if (!low(pair)) continue
    assert(low(poses[0][i]), 'Introduced a low crossover for ' + archive.roster[i].id + ' at ' + k / fps)
    close++
  }
  if (previous)
    steps.set(
      k,
      poses.map((p, i) => distance(p[player][1], previous[i][player][1])),
    )
  if (k === 1002 && seed === 83167) {
    const nine = archive.roster.findIndex((p) => p.id === 'home-9')
    assert.deepEqual(poses[0][nine], poses[1][nine], 'Changed a low crossover')
  }
  previous = poses
}
for (const old of [false, true]) {
  sample((first * TICK_HZ) / fps, old)
  assert.deepEqual(sample((last * TICK_HZ) / fps, old), previous[old ? 0 : 1], 'A reverse seek changed the fit')
}
assert.deepEqual(before, archive.events)
console.log(close, 'low ankle pairs in the candidate. All also occurred in the original.')
console.log(
  'Seed',
  seed,
  'checked',
  contacts,
  'touch and strike times,',
  last - first + 1,
  'samples and 22 players in both arms.',
)
if (seed === 83167) {
  for (const v of steps.get(883)) assert(v < 1e-6, 'The planted ankle moved')
  for (const start of [886, 984]) {
    const window = Array.from({ length: 6 }, (_, i) => steps.get(start + i))
    const peak = [0, 1].map((i) => Math.max(...window.map((w) => w[i])))
    assert(peak[1] < peak[0], 'A jump moved into the neighboring frames')
    for (const [i, pair] of window.entries())
      console.log(((start + i) / fps).toFixed(4) + ' s', ...pair.map((x) => x.toFixed(2) + ' cm'))
  }
}

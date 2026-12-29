import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { SkinnedMesh, Vector3 } from 'three'
import { loadAthlete, readAthlete, type Athlete } from '../src/body/athlete.ts'
import { parseAthlete, restoreAthlete } from '../src/body/athlete-data.ts'
import { Animator, makeClips } from '../src/body/animation.ts'
import { contacts, leftFooted, type MatchPose } from '../src/body/contacts.ts'
import { initialWorld } from '../src/body/controller.ts'
import { loadSimplifier, simplify } from '../src/body/detail.ts'
import { motionChecksum, motionHeader } from '../src/body/motion-data.ts'
import { parseMovements } from '../src/body/movement.ts'
import { createSkeleton } from '../src/body/rig.ts'
import { performances, technique } from '../src/body/techniques.ts'
import { displayRadius } from '../src/match-view/stage.ts'
import type { MatchEvent } from '../src/small-match/model.ts'
import { packAthlete } from '../tools/pack-athlete.ts'

const exported = readFileSync('src/body/athlete.bin')
const athlete = readAthlete(new Response(exported))
const runner = {id:'seven',team:0 as const,number:7,keeper:false,x:0,y:0,facing:0}
const ball = {x:.61,y:0,z:0}
const event: MatchEvent = {player:runner.id,team:0,position:ball,time:.025,kind:'strike'}

test('the fitted player survives a slow download and time in a hidden tab', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = Object.assign(new EventTarget(), { hidden: false })
  Object.assign(globalThis, { window: { document: page } })
  t.after(() => { Reflect.deleteProperty(globalThis, 'window') })
  let signal: AbortSignal
  let body: ReadableStreamDefaultController<Uint8Array>
  const request = t.mock.method(globalThis, 'fetch', async (_: URL, options: RequestInit) => {
    signal = options.signal!
    t.mock.timers.tick(4000)
    return new Response(new ReadableStream({ start(controller) { body = controller } }))
  })
  const result = loadAthlete()
  await setImmediate()
  t.mock.timers.tick(4000)
  body!.enqueue(exported.subarray(0, 4096))
  await setImmediate()
  t.mock.timers.tick(4000)
  for (const hidden of [true, false]) {
    page.hidden = hidden
    page.dispatchEvent(new Event('visibilitychange'))
    t.mock.timers.tick(hidden ? 30000 : 4000)
  }
  body!.enqueue(exported.subarray(4096))
  body!.close()
  assert.deepEqual((await result).library, (await athlete).library)
  assert.equal(request.mock.callCount(), 1)
  t.mock.timers.tick(7000)
  assert.equal(signal!.aborted, false)
})

test('an interrupted footballer gets one fresh copy with the same recorded moves', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(exported))
  request.mock.mockImplementationOnce(async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(exported.subarray(0, 4096)) },
    pull(controller) { controller.error(new TypeError('Connection reset')) },
  })))
  assert.deepEqual((await loadAthlete()).library, (await athlete).library)
  const [first, second] = request.mock.calls
  assert.equal(request.mock.callCount(), 2)
  assert.equal(first.arguments[0], second.arguments[0])
  assert.equal(second.arguments[1]?.cache, 'reload')
})

test('invalid or unavailable footballers go straight to fallback', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Offline') })
  const responses = [
    new Response(Uint8Array.of(1, 2, 3)),
    new Response(exported.subarray(0, -1)),
    new Response(gzipSync('{"version":4}')),
    new Response(null, { status: 404 }),
    new Response(null, { status: 502, headers: { 'Retry-After': '10' } }),
  ]
  for (const response of responses) {
    request.mock.mockImplementationOnce(async () => response)
    await assert.rejects(loadAthlete())
  }
  await assert.rejects(loadAthlete(), /Offline/)
  assert.equal(request.mock.callCount(), responses.length + 1)
})

test('a replacement footballer cannot extend the silence timer or keep resetting its own limit', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const request = t.mock.method(globalThis, 'fetch', async (_: URL, { signal }: RequestInit) =>
    new Response(new ReadableStream({
      start(controller) {
        t.mock.timers.tick(5)
        controller.enqueue(exported.subarray(0, 4096))
        signal!.onabort = () => controller.error(signal!.reason)
      },
    })))
  for (const gap of [0, 6990, 7000]) {
    request.mock.mockImplementationOnce(async (_: URL, { signal }: RequestInit) => {
      t.mock.timers.tick(gap)
      signal!.throwIfAborted()
      return new Response(null, { status: 504 })
    })
    const failed = assert.rejects(loadAthlete())
    await setImmediate()
    if (gap < 7000) {
      const signal = request.mock.calls.at(-1)!.arguments[1]!.signal!
      t.mock.timers.tick(Math.min(50, 7000 - gap) - 6)
      assert.equal(signal.aborted, false)
      t.mock.timers.tick(1)
      assert.equal(signal.aborted, true)
    }
    await failed
  }
  assert.equal(request.mock.callCount(), 5)
})

test('the smaller match download restores every clip and both fitted meshes', async () => {
  const reduce = await loadSimplifier()
  const packed = await packAthlete(exported)
  assert(packed.length < exported.length)
  const source = await athlete
  const decoded = await readAthlete(new Response(packed))
  assert.deepEqual(Object.keys(decoded.library.clips), Object.keys(source.library.clips))
  assert.deepEqual(decoded.library, source.library)
  assert(decoded.levels)
  for (const hair of ['Crop', 'Sweep'] as const) {
    const original = source.geometry(hair), restored = decoded.geometry(hair)
    for (const detail of ['close','middle','tactical'] as const) {
      const a = simplify(original,detail,reduce)
      const b = simplify(restored,detail,undefined,detail==='close' ? undefined : decoded.levels[hair][detail])
      assert.deepEqual(b.index!.array, a.index!.array)
      for (const [name, attr] of Object.entries(a.attributes))
        assert.deepEqual(b.attributes[name].array, attr.array, hair + ' ' + detail + ' ' + name)
    }
  }
  await assert.rejects(readAthlete(new Response(packed.subarray(0, -1))))
  await assert.rejects(readAthlete(new Response(gzipSync('{"version":4}'))), /Unknown footballer format/)
  const bytes = gunzipSync(packed)
  const invalid = parseAthlete(bytes)
  assert('version' in invalid && invalid.levels)
  // The previous JSON format must still load through the same reader.
  const legacy = await readAthlete(new Response(gzipSync(JSON.stringify(invalid))))
  assert.deepEqual(legacy.library, source.library)
  assert.deepEqual(legacy.levels, decoded.levels)
  invalid.levels.tactical[0].Sweep[0] = -1
  await assert.rejects(readAthlete(new Response(gzipSync(JSON.stringify(invalid)))), /Invalid footballer index/)

  const { header, start } = motionHeader<{ athlete: Athlete }>(bytes.subarray(5))
  bytes[5 + start] ^= 1
  await assert.rejects(readAthlete(new Response(gzipSync(bytes))), /Damaged footballer data/)
  // Even with a matching checksum, never allocate from an unchecked count.
  header.athlete.skin.shapes.Coil.position = [4294967295, 4]
  const huge = Buffer.from(JSON.stringify(header))
  const truncated = Buffer.concat([bytes.subarray(0, 9), huge])
  truncated.writeUInt32LE(huge.length, 5)
  truncated.writeUInt32LE(motionChecksum(truncated.subarray(5)), 1)
  assert.throws(() => parseAthlete(truncated), /Invalid footballer array/)
})

test('paired takes keep asymmetric edits, unmatched clips and their original order', async () => {
  const source = JSON.parse(gunzipSync(exported).toString())
  const { Carry_L, Carry_R, Chip_L, Chip_R, Volley_L } = source.clips
  Carry_L.focus++
  Carry_L.rotations[100] += 7
  Chip_R.rotations.splice(0, 4 * source.bones.length)
  source.clips = { Chip_R, Carry_R, Volley_L, Carry_L, Chip_L }
  source.metadata = { $n: 100, $w: 2, range: [1, 2] }
  Volley_L.rotations[0] = 5000000
  const json = JSON.stringify(source)
  const packed = await packAthlete(gzipSync(json))
  const read = () => {
    const data = parseAthlete(gunzipSync(packed))
    assert('version' in data && data.residuals)
    return { ...data, residuals: data.residuals }
  }
  const data = read()
  assert.deepEqual(Object.keys(data.residuals), ['Carry_L'])
  assert.equal(JSON.stringify(restoreAthlete(data).athlete), json)
  const missing = read(), short = read(), changed = read()
  delete missing.athlete.clips.Carry_R
  short.residuals.Carry_L.values.pop()
  changed.athlete.clips.Carry_R.rotations[1]++
  assert.throws(() => restoreAthlete(missing), /Invalid footballer pair/)
  assert.throws(() => restoreAthlete(short), /Incomplete footballer pair/)
  assert.throws(() => restoreAthlete(changed), /Damaged footballer pair/)
})

test('older packed takes store both feet independently', () => {
  // Two frames of second differences, in frame order (v1) or channel order (v2).
  for (const version of [1, 2]) {
    const rotations = version === 1 ? [1,2,3,4, 0,0,1,-1] : [1,0, 2,0, 3,1, 4,-1]
    const clips = {
      Pass_L: { focus: 0, rotations },
      Pass_R: { focus: 1, rotations: rotations.map(x => x * 2) },
    }
    const shape = () => ({ position: [], normal: [] })
    const skin: Athlete['skin'] = {
      shapes: { Coil: shape(), Sweep: shape() }, indices: [], joints: [], weights: [], colors: [],
      panels: ['shirt', 'shirt', 'shirt'],
    }
    const block = { Crop: [0,1,1], Sweep: [0,1,1] }
    const levels = version === 1 ? undefined : { tactical: [block], middle: [block] }
    const { athlete } = restoreAthlete({ version, levels, athlete: { bones: ['Hips'], hz: 60, clips, skin } })
    assert.deepEqual(athlete.clips.Pass_L.rotations, [1,2,3,4, 2,4,7,7])
    assert.deepEqual(athlete.clips.Pass_R.rotations, [2,4,6,8, 4,8,14,14])
  }
})

test('the fitted skin keeps its four weights and both variants at match detail levels',async()=>{
  const {geometry} = await athlete
  const reduce = await loadSimplifier()
  for (const haircut of ['Crop','Sweep'] as const) {
    const source = geometry(haircut)
    for (const detail of ['close','middle','tactical'] as const) {
      const mesh = simplify(source,detail,reduce)
      assert(mesh.index!.count/3 <= {close:12000,middle:6000,tactical:2300}[detail])
      const {skinIndex,skinWeight,position} = mesh.attributes
      for (let i=0;i<position.count;i++) {
        let sum = 0
        for (let j=0;j<4;j++) {
          assert(skinIndex.array[4*i+j]<22)
          sum += skinWeight.array[4*i+j]
        }
        assert(Math.abs(1-sum)<.0003)
      }
    }
  }
})

test('all ten gestures have two feet and a complete pose at Focus',async()=>{
  const {library} = await athlete
  const cases: [string,Partial<MatchEvent>,number,number,number,number][] = [
    ['InsidePass',{},0,1,0,0], ['CurvePass',{},0,1,1,0], ['OutsidePass',{},0,1,-1,0],
    ['PowerShot',{action:'shoot'},0,1,0,0], ['Chip',{},0,1,0,.4], ['Volley',{},.2,1,0,.1],
    ['Cushion',{kind:'touch'},0,.05,0,0], ['Carry',{action:'carry'},0,.5,0,0],
    ['InsideCut',{kind:'touch'},0,.1,.3,0], ['SoleDrag',{kind:'touch'},0,-.3,0,0],
  ]
  for (const [name,info,height,dx,dy,z] of cases) {
    for (const left of [false,true]) {
      assert.equal(technique({...event,...info},0,left,height,{x:ball.x+dx,y:left?dy:-dy,z}),name)
      const take = library.clips[name+(left?'_L':'_R')]
      const length = take.rotations.length/(4*library.bones.length)
      assert(Number.isInteger(length) && take.focus>0 && take.focus<length-1)
    }
  }
})

test('only a resolved boot triggers a pose, with no root travel or seek history',async()=>{
  const {geometry,library} = await athlete
  const motion = parseMovements(Uint8Array.from(readFileSync('public/motion/actions.bin')).buffer)
  const mirrored = leftFooted(motion)
  const {joints,skeleton} = createSkeleton()
  const mesh = new SkinnedMesh(geometry('Crop'))
  mesh.add(joints.Hips)
  mesh.bind(skeleton)
  const actor = new Animator({mesh,joints},makeClips(motion),makeClips(mirrored,['Kick'])[0])
  const frames = [0,1].map(tick=>({tick,players:[runner],boots:[{x:.4,y:0,plant:1 as const,phase:0,swing:10}],ball}))
  const events = [{...event,action:'shoot' as const}]
  const reach = contacts(runner.id,frames,{events,radius:displayRadius})
  const sample = (time: number) => {
    const p: MatchPose = initialWorld(motion).player
    p.facing = 0
    const left = reach(time,p,motion,mirrored)
    return {p,left}
  }
  const cue = performances(library,runner.id,frames,events,time=>sample(time).p.contact?.foot)
  assert.equal(performances(library,runner.id,frames,events,()=>undefined)(event.time),undefined)
  assert.equal(cue(event.time)?.take,library.clips.PowerShot_L)
  const pose = (time: number,enabled = true) => {
    const {p,left} = sample(time)
    actor.pose(p,ball,left,enabled ? cue(time) : undefined)
    assert.deepEqual(mesh.position.toArray(),[0,0,0])
    return joints.LeftArm.quaternion.clone()
  }
  const baseline = pose(event.time,false), focus = pose(event.time)
  assert(focus.angleTo(baseline)>.05)
  const vertex = new Vector3(), centre = new Vector3(ball.x,displayRadius,ball.y)
  const position = mesh.geometry.attributes.position
  let gap = Infinity
  for (let i=0;i<position.count;i++) {
    if (position.getY(i)>.13 || position.getX(i)<0) continue
    mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld)
    gap = Math.min(gap,vertex.distanceTo(centre)-displayRadius)
  }
  assert(Math.abs(gap)<.015)
  pose(.7)
  assert(focus.angleTo(pose(event.time))<1e-6)
  actor.dispose()
})

test('keeper handling cannot set a boot target or borrow a nearby foot gesture', async () => {
  const {library} = await athlete
  const motion = parseMovements(Uint8Array.from(readFileSync('public/motion/actions.bin')).buffer)
  const mirrored = leftFooted(motion)
  const keeper = {...runner,keeper:true}
  const frames = [0,1,2].map(tick=>({tick,players:[keeper],boots:[{x:.4,y:0,plant:1 as const,phase:0,swing:10}],ball}))
  const touch: MatchEvent = {...event,kind:'touch',action:'pass'}
  function target(events: MatchEvent[]) {
    const pose: MatchPose = initialWorld(motion).player
    pose.facing = 0
    contacts(keeper.id,frames,{events,radius:displayRadius})(event.time,pose,motion,mirrored)
    return pose.contact
  }
  for (const handling of ['throw','catch','parry','torso'] as const) {
    const handled = Object.freeze({...touch,handling})
    assert.equal(target([handled]),undefined,handling)
    // A real adjacent kick can still make the reach sampler report a foot.
    assert.equal(performances(library,keeper.id,frames,[handled],()=>0)(event.time),undefined)
    for (const boot of [touch,event]) {
      const clean = target([boot])
      assert.equal(clean?.weight,1)
      assert.deepEqual(target([handled,boot]),clean)
      const genuine = performances(library,keeper.id,frames,[boot],()=>0)(event.time)
      assert.ok(genuine?.take)
      const cue = performances(library,keeper.id,frames,[handled,boot],()=>0)
      assert.equal(cue(event.time)?.take,genuine.take)
    }
  }
})

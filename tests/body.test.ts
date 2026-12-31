import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Quaternion, SkinnedMesh, Triangle, Vector3 } from 'three'
import { Animator, makeClips } from '../src/body/animation.ts'
import { boot, soleHeight } from '../src/body/boots.ts'
import { contacts, leftFooted } from '../src/body/contacts.ts'
import { displayRadius } from '../src/match-view/stage.ts'
import { TICK_HZ } from '../src/types.ts'
import { RADIUS } from '../src/physics/types.ts'
import { initialWorld, placeBall, sampleBoots, step } from '../src/body/controller.ts'
import { geometry } from '../src/body/footballer.ts'
import { parseMovements } from '../src/body/movement.ts'
import { parseRecordings } from '../src/body/recordings.ts'
import { createSkeleton, rest, sides } from '../src/body/rig.ts'
import { Session } from '../src/body/session.ts'
import { Surface } from '../src/body/surface.ts'

const data = (name: string) => Uint8Array.from(readFileSync('public/motion/'+name+'.bin')).buffer
const motion = parseMovements(data('actions'))

function player(left?: typeof motion) {
  const { joints, skeleton } = createSkeleton()
  const mesh = new SkinnedMesh(geometry('Sweep'))
  mesh.add(joints.Hips)
  mesh.bind(skeleton)
  mesh.computeBoundingSphere()
  return new Animator({mesh,joints},makeClips(motion),left && makeClips(left,['Kick'])[0])
}

test('the generated skin has no collapsed triangles in the bind pose', () => {
  const triangle = new Triangle()
  for (const hair of ['Sweep','Crop'] as const) {
    const { index, attributes } = geometry(hair)
    assert(index)
    for (let i=0;i<index.count;i+=3) {
      triangle.setFromAttributeAndIndices(attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2))
      assert(triangle.getArea()>0, hair+' triangle '+i/3)
    }
  }
})

test('sole height matches the full skin blend even with the boot rolled over', () => {
  const { joints } = createSkeleton()
  const point = new Vector3()
  for (const side of sides) {
    const g = new Surface()
    boot(g,side,side==='Left' ? 1 : -1)
    const {position,skinWeight} = g.geometry().attributes
    const foot = joints[side+'Foot'], toe = joints[side+'ToeBase']
    function height(name: string, i: number) {
      const [x,y,z] = rest[name]
      // Bind offsets are stored as Float32 before either bone transforms them.
      return point.set(Math.fround(position.getX(i)-x),Math.fround(position.getY(i)-y),
        Math.fround(position.getZ(i)-z)).applyMatrix4(joints[name].matrixWorld).y
    }
    // The lowest vertex has zero, full or partial toe weight. Pose 24 needs
    // the largest weight when the toe lowers a layer. Pose 25 catches
    // rounding differences from replacing a full blend with k.
    for (const n of [0,1,3,24,25]) {
      foot.rotation.set(n*.39,n*.1,n*.317)
      toe.rotation.set(n*.21,n*.33,n*.24)
      foot.updateMatrixWorld(true)
      let low = Infinity
      for (let i=0; i<position.count; i++) {
        const h = height(side+'Foot',i), k = height(side+'ToeBase',i)
        low = Math.min(low,h+(k-h)*skinWeight.getY(i))
      }
      assert.equal(soleHeight(side,foot,toe),low)
    }
  }
})

test('the same swing can miss or send the independent ball in either direction', () => {
  const results = [-.35,-.15,.30].map(x=>{
    const world = initialWorld(motion)
    world.ball = placeBall(world.player,.46,x)
    const start = structuredClone(world.ball)
    for (let i=0;i<145;i++) {
      step(world,{kick:i===0},motion)
      if (!world.touch) assert.deepEqual(world.ball,start)
    }
    return world
  })
  const [left,right,miss] = results
  assert(left.ball.velocity.x<0 && right.ball.velocity.x>0)
  assert.equal(left.touch?.side,'Right')
  assert.equal(miss.touch,undefined)
  assert.deepEqual(left.player,miss.player)
})

test('replaying and branching a target run preserves the fixed clock and does not tow the ball', () => {
  const session = new Session(motion)
  const target = {x:4,y:-3}
  const start = structuredClone(session.world.ball)
  for (let i=0;i<460;i++) session.advance({target,speed:4})
  const end = structuredClone(session.world)
  assert(Math.hypot(end.player.x-target.x,end.player.y-target.y)<.01)
  assert.equal(end.player.speed,0)
  assert.deepEqual(end.ball,start)
  session.seek(120)
  while (session.world.tick<end.tick) session.advance({})
  assert.deepEqual(session.world,end)
  session.seek(120)
  session.branch()
  while (session.world.tick<end.tick) session.advance({target,speed:4})
  assert.deepEqual(session.world,end)
  session.seek(120)
  session.branch()
  session.advance({})
  assert.equal(session.last,121)
})

test('each seek restores a separate world through a kick, a turn and a history wrap', () => {
  const session = new Session(motion)
  for (let i=0;i<1200;i++) session.advance({})
  function edit(value: unknown) {
    if (!value || typeof value!=='object') return
    for (const [key,field] of Object.entries(value)) {
      if (typeof field==='number') Object.assign(value,{[key]:-1})
      else edit(field)
    }
  }
  let released = false
  for (let i=0;i<200;i++) {
    session.advance(i<145 ? {kick:i===0} : {turn:3})
    const frame = structuredClone(session.world)
    released ||= frame.player.boots.some(b=>b.release)
    // Change both the live simulation and the first restored copy.
    for (let j=0;j<2;j++) {
      edit(session.world)
      session.seek(frame.tick)
      assert.deepEqual(session.world,frame)
    }
  }
  assert(released && session.world.touch && session.world.orientation[3]!==1)
  session.seek(0)
  assert.equal(session.world.tick,200)
  assert(!('touch' in session.world))
})

test('placing a ball during replay preserves aliases inside a snapshot only', () => {
  const session = new Session(motion)
  session.advance({})
  session.seek(0)
  const boot = session.world.player.boots[0]
  boot.heel = boot.toe
  session.place()
  session.seek(0)
  const restored = session.world.player.boots[0]
  assert.equal(restored.heel,restored.toe)
  assert.notEqual(restored.toe,boot.toe)

  restored.heel = {...restored.toe}
  const point = {x:2,y:3,marker:restored.toe}
  session.place(point)
  assert.equal(session.last,0)
  const saved = structuredClone(session.world)
  point.marker.x++
  for (let i=0;i<2;i++) {
    session.seek(0)
    assert.deepEqual(session.world,saved)
    const toe = session.world.player.boots[0].toe
    const { position } = session.world.ball
    assert('marker' in position && position.marker===toe)
    toe.x++
  }
  const tag = Symbol('marker')
  const tagged = {x:2,y:3,[tag]:point}
  session.place(tagged)
  session.seek(0)
  assert(!(tag in session.world.ball.position))
})

test('skin follows the strike and planted soles without changing simulation state', () => {
  const model = player()
  const world = initialWorld(motion)
  let support = 0
  for (let i=0;i<400;i++) {
    const action = i<150 ? {kick:i===0} : i<280 ? {turn:3} : {direction:{x:1,y:0},speed:4}
    step(world,action,motion)
    const saved = structuredClone(world)
    const { player:p, ball } = world
    model.pose(p,ball.position)
    if (i%10===0) model.pose(p,ball.position)
    assert.deepEqual(world,saved)
    assert.deepEqual(model.mesh.position.toArray(),[p.x,0,p.y])
    for (const [j,s] of sides.entries()) {
      const foot = model.joints[s+'Foot'], toe = model.joints[s+'ToeBase']
      const low = soleHeight(s,foot,toe)
      assert(low>-.0002)
      if (p.boots[j].plant) {
        assert(low<.003)
        support++
      }
      if (world.touch && world.tick-world.touch.tick<1 && s===world.touch.side) {
        const b = p.boots[j].toe
        const rendered = new Vector3(0,.019,.026).applyMatrix4(toe.matrixWorld)
        assert(rendered.distanceTo(new Vector3(b.x,b.z,b.y))<.001)
      }
    }
  }
  assert(world.touch && support>200)
})

test('all retained research poses keep the boots over the floor and bend continuously through seeks', () => {
  const model = player()
  const clips = parseRecordings(data('recordings'))
  const intervals = ['LeftLeg','RightLeg','LeftForeArm','RightForeArm']
  const prev = intervals.map(()=>new Quaternion())
  let frames = 0
  for (const clip of clips) {
    let contacts = 0
    for (const i of clip.tracks[0].times.keys()) {
      model.inspect(clip,i)
      const low = Math.min(...sides.map(side=>soleHeight(side,model.joints[side+'Foot'],model.joints[side+'ToeBase'])))
      assert(low>-.0002,clip.name+' below turf at '+i)
      if (low<.003) contacts++
      assert(model.mesh.boundingSphere!.containsPoint(model.joints.Hips.position))
      for (const [j,name] of intervals.entries()) {
        const q = model.joints[name].quaternion
        if (i) assert(q.angleTo(prev[j])<.5,clip.name+' flipped '+name+' at '+i)
        prev[j].copy(q)
      }
      frames++
    }
    assert(contacts>0)
    model.inspect(clip,0)
    assert(model.joints.Hips.position.length()<1.25)
  }
  assert.equal(frames,2690)
  const state = initialWorld(motion)
  model.pose(state.player)
  const other = player()
  other.pose(state.player)
  for (const [key,bone] of Object.entries(model.joints)) {
    assert(bone.quaternion.angleTo(other.joints[key].quaternion)<.001,key)
  }
})

function bootVertices({mesh}: Animator, visit: (point: Vector3, bindX: number) => void) {
  const vertices = mesh.geometry.attributes.position, point = new Vector3()
  for (let i=0; i<vertices.count; i++) {
    if (vertices.getY(i)>.13) continue
    visit(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld),vertices.getX(i))
  }
}

function bootGap(actor: Animator, ball: Vector3, plant = 0) {
  let gap = Infinity
  bootVertices(actor,(point,x)=>{
    if (x*plant>=0) gap = Math.min(gap,point.distanceTo(ball)-RADIUS)
  })
  return gap
}
test('a replayed strike reaches the displayed ball with either support foot and survives a reverse seek', () => {
  assert.equal(displayRadius,RADIUS)
  const mirrored = leftFooted(motion)
  const actor = player(mirrored)
  const centre = { x:.61, y:0, z:0 }
  const ball = new Vector3(centre.x,displayRadius,0)
  for (const plant of [-1,1] as const) {
    const runner = { id:'seven', team:0 as const, number:7, keeper:false, x:0, y:0, facing:0 }
    const boot = { x:.4, y:0, plant, phase:0, swing:10 }
    const frames = [0,1].map(tick => ({ tick, players:[runner], boots:[boot], ball:centre }))
    const impact = { player:runner.id, team:runner.team, position:centre, time:.025, kind:'strike' as const }
    const sample = contacts(runner.id,frames,{events:[impact],radius:displayRadius})
    const pose = (t:number) => {
      const p = initialWorld(motion).player
      p.facing = 0
      const left = sample(t,p,motion,mirrored)
      actor.pose(p,centre,left)
      return bootGap(actor,ball,plant)
    }
    const gap = pose(impact.time)
    assert(Math.abs(gap)<.015)
    const support = plant === -1 ? 'Left' : 'Right'
    assert(Math.abs(soleHeight(support,actor.joints[support+'Foot'],actor.joints[support+'ToeBase']))<.003)
    assert(pose(.6)>.18)
    assert(Math.abs(pose(impact.time)-gap)<1e-6)
  }
})

test('a running touch arrives at the recorded swing speed and releases with the effort of the strike', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const runner = {id:'eight',team:0 as const,number:8,keeper:false,x:0,y:0,facing:0,speed:2.7}
  const ball = {x:.61,y:0,z:0}
  const event = {time:0,kind:'strike' as const,player:runner.id,team:runner.team,position:ball}
  const toe = (swing:number, dt:number) => {
    const boot = {x:.4,y:0,plant:-1 as const,phase:0,swing}
    const frames = [{tick:0,players:[runner],boots:[boot],ball}]
    const apply = contacts(runner.id,frames,{events:[event],radius:RADIUS})
    const p = initialWorld(motion).player
    Object.assign(p,{x:runner.speed*dt,facing:0,speed:runner.speed,phase:.4})
    p.weights.Idle = 0
    p.weights.Jog = 1
    const left = apply(dt,p,motion,mirror)
    actor.pose(p,undefined,left)
    let front = -Infinity
    bootVertices(actor,(point,x)=>{ if (x<0) front = Math.max(front,point.x) })
    return front
  }
  // The runner's velocity must not be counted a second time at impact.
  const step = 1/240
  assert(Math.abs((toe(2.6,0)-toe(2.6,-step))/step-2.6)<.3)
  const dt = 1/TICK_HZ, front = ball.x-RADIUS+runner.speed*dt
  assert(toe(2.6,dt)<front+.4*dt)
  assert(toe(12,dt)>front+.1)
})

test('a long step releases the straight knee progressively as the sole lifts', () => {
  const actor = player()
  const p = initialWorld(motion).player
  const stride = { ...p, support:[{weight:.8, heading:p.facing}] }
  // A 43 cm step puts the next ankle just beyond the leg's reach.
  const boot = stride.boots[0]
  boot.ankle.y += .43
  const knee = actor.joints.LeftLeg.quaternion
  actor.pose(stride)
  const start = knee.clone(), last = knee.clone()
  for (let mm=2;mm<=32;mm+=2) {
    boot.clearance = mm/1000
    actor.pose(stride)
    assert(knee.angleTo(last)<Math.PI/36, 'knee jumped at '+mm+' mm')
    last.copy(knee)
  }
  assert(knee.angleTo(start)>Math.PI/18)
})

function plantedLeft(actor: Animator) {
  const {LeftFoot,LeftToeBase} = actor.joints
  assert(Math.abs(soleHeight('Left',LeftFoot,LeftToeBase))<.002)
  return new Vector3().setFromMatrixPosition(LeftToeBase.matrixWorld)
}

test('a receive and pass share a planted sole and an impossible contact cannot pull the leg', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const playerId = 'eight'
  const runner = {id:playerId,number:8,team:0 as const,keeper:false,y:0,facing:0,speed:.5}
  const frames = Array.from({length:10},(_,tick)=>{
    const x = tick*.025
    return {tick,players:[{...runner,x}],boots:[{x:x+.4,y:0,plant:-1 as const,phase:0,swing:10}],
      ball:{x:x+.61,y:0,z:0}}
  })
  const receive = {kind:'touch' as const,player:playerId,team:runner.team,time:.10,position:frames[2].ball}
  const pass = {...receive,kind:'strike' as const,time:.25,position:frames[5].ball}
  const replay = contacts(playerId,frames,{events:[receive,pass],radius:RADIUS})
  let first: Vector3 | undefined
  for (let i=0;i<=18;i++) {
    const t = receive.time+i/120
    const p = initialWorld(motion).player
    p.x = t*.5
    p.facing = 0
    actor.pose(p,undefined,replay(t,p,motion,mirror))
    const toe = plantedLeft(actor)
    first ??= toe
    assert(toe.distanceTo(first)<.002)
  }
  const distant = {...pass,position:{x:4,y:0}}
  const p = initialWorld(motion).player
  contacts(playerId,frames,{events:[distant],radius:RADIUS})(pass.time,p,motion,mirror)
  assert.equal(p.weights.Kick,0)
  assert.deepEqual(p.boots,sampleBoots(motion,p,false))
})

test('a run of rear touches meets the ball without dragging the other sole', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const runner = {id:'backing',number:4,team:0 as const,keeper:false,y:0,facing:0,speed:.8}
  const frames = Array.from({length:10},(_,tick)=>{
    const x = -runner.speed*tick/TICK_HZ
    const boot = {x:x+.4,y:0,plant:1 as const,phase:Math.PI,swing:0}
    const ball = {x:boot.x-Math.sqrt(.21**2-.07**2),y:.07,z:0}
    return {tick,players:[{...runner,x}],boots:[boot],ball}
  })
  const events = frames.slice(1,8).map(f=>({kind:'touch' as const,player:runner.id,team:runner.team,
    time:f.tick/TICK_HZ,position:f.ball}))
  const replay = contacts(runner.id,frames,{events,radius:RADIUS})
  let fixed: Vector3 | undefined
  for (let tick=7; tick>=1; tick-=.5) {
    const time = tick/TICK_HZ
    const p = {...initialWorld(motion).player,x:-runner.speed*time,facing:0}
    actor.pose(p,undefined,replay(time,p,motion,mirror))
    const ball = new Vector3(p.x+frames[0].ball.x,RADIUS,frames[0].ball.y)
    const gap = bootGap(actor,ball)
    assert(Math.abs(gap)<.003)
    const toe = plantedLeft(actor)
    fixed ??= toe
    assert(toe.distanceTo(fixed)<.002)
  }
})

test('an ordinary walking step keeps its footprint through out-of-order seeks', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const runner = {id:'walking',number:4,team:0 as const,keeper:false,y:0,facing:0,speed:1.2}
  const frames = Array.from({length:11},(_,tick)=>{
    const x = tick*runner.speed/TICK_HZ
    return {tick,players:[{...runner,x}],boots:[{x:x+.4,y:0,plant:-1 as const,phase:0,swing:0}],
      ball:{x:10,y:0,z:0}}
  })
  const sample = contacts(runner.id,frames,{events:[],radius:RADIUS})
  let first: Vector3 | undefined
  for (const tick of [5,2,8,5]) {
    const p = {...initialWorld(motion).player,x:frames[tick].players[0].x,facing:0,phase:tick*.05}
    p.weights.Idle = 0
    p.weights.Walk = 1
    actor.pose(p,undefined,sample(tick/TICK_HZ,p,motion,mirror))
    const toe = plantedLeft(actor)
    first ??= toe
    assert(toe.distanceTo(first)<.002)
  }
})

function crossStep(forward: number, lateral: number) {
  const speed = Math.hypot(forward,lateral)
  const runner = {id:'cross',number:4,team:0 as const,keeper:false,facing:0,speed}
  const frames = Array.from({length:8},(_,tick)=>{
    const x = tick*forward/TICK_HZ, y = -tick*lateral/TICK_HZ
    const plant: -1 | 1 = tick<4 ? -1 : 1
    return {tick,players:[{...runner,x,y}],boots:[{x:x+.4,y,plant,phase:0,swing:0}],ball:{x:10,y:0,z:0}}
  })
  return { speed, sample:contacts(runner.id,frames,{events:[],radius:RADIUS}) }
}

test('the swing clears a loaded heel without dragging it sideways on release', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const {speed,sample} = crossStep(1,4)
  const at = (frame: number, original = false) => {
    const t = frame/60
    const p = {...initialWorld(motion).player,x:t,y:-4*t,facing:0,speed,phase:(.75+2*t)%1}
    p.weights.Idle = 0
    p.weights.Jog = 1
    actor.pose(p,undefined,sample(t,p,motion,mirror,original))
    return actor.joints.LeftFoot.getWorldPosition(new Vector3())
  }
  const heel = at(8)
  const lifted = at(9)
  // At 60 Hz the old correction moves a loaded ankle by more than a boot's
  // width in one sample. Keep the replacement under ten centimetres.
  assert(lifted.distanceTo(heel)<.10)
  // The blind comparison can still reproduce the unmodified step. Playing
  // it or seeking backwards must leave the regular pose untouched.
  assert(at(9,true).distanceTo(at(8,true))>.12)
  assert(at(9).distanceTo(lifted)<1e-8)
  assert(at(8).distanceTo(heel)<1e-8)
})

test('a crossover step settles without snapping the landing knee', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const {speed,sample} = crossStep(0,4)
  const p = {...initialWorld(motion).player,x:0,facing:0,speed}
  p.weights.Idle = 0
  p.weights.SideLeft = 1
  const knee = actor.joints.RightLeg.quaternion, last = new Quaternion()
  // Follow a quarter second of sideways travel through the right plant.
  const hz = 120
  for (let i=0;i<=hz/4;i++) {
    const t = i/hz
    p.y = -t*speed
    p.phase = 2*t
    actor.pose(p,undefined,sample(t,p,motion,mirror))
    if (i) assert(knee.angleTo(last)<Math.PI/30,'landing knee jumped at '+i)
    last.copy(knee)
  }
  assert(Math.abs(soleHeight('Right',actor.joints.RightFoot,actor.joints.RightToeBase))<.001)
})

test('a diagonal crossover clears the standing boot without lifting it', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const {speed,sample} = crossStep(1,3)
  const t = .125
  const p = {...initialWorld(motion).player,x:t,y:-3*t,facing:0,speed,phase:.375}
  p.weights.Idle = 0
  p.weights.Jog = .25
  p.weights.SideLeft = .75
  actor.pose(p,undefined,sample(t,p,motion,mirror))
  const {LeftFoot,LeftToeBase,RightFoot,RightToeBase} = actor.joints
  assert(Math.abs(soleHeight('Left',LeftFoot,LeftToeBase))<.002)
  // The swinging studs must pass above the raised toe of the other boot.
  assert(soleHeight('Right',RightFoot,RightToeBase)>.07)
})

function movingStep(speed: number, length: number, dx: number, y: number) {
  const runner = {id:'runner',number:4,team:0 as const,keeper:false,y:0,facing:0,speed}
  const frames = Array.from({length},(_,tick)=>{
    const x = tick*speed/TICK_HZ
    return {tick,players:[{...runner,x}],boots:[{x:x+.4,y:0,plant:-1 as const,phase:0,swing:0}],
      ball:{x:x+dx,y,z:0}}
  })
  return {runner,frames}
}

test('a rolling ball can pass the planned landing spot without a visual touch', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const {runner,frames} = movingStep(1.4,11,.62,-.11)
  const sample = contacts(runner.id,frames,{events:[],radius:RADIUS})
  for (const tick of [0,.5,1,2,3]) {
    const x = tick*runner.speed/TICK_HZ
    const p = {...initialWorld(motion).player,x,facing:0,phase:tick/TICK_HZ,speed:runner.speed}
    p.weights.Idle = 0
    p.weights.Walk = 1
    actor.pose(p,undefined,sample(tick/TICK_HZ,p,motion,mirror))
    const ball = new Vector3(x+frames[0].ball.x,RADIUS,frames[0].ball.y)
    bootVertices(actor,point=>assert(point.distanceTo(ball)>RADIUS))
  }
})

test('a long series of touches allows another step without sliding the supporting sole', () => {
  const mirror = leftFooted(motion), actor = player(mirror)
  const {runner,frames} = movingStep(3.4,8,.61,0)
  const events = frames.map(f=>({kind:'touch' as const,player:runner.id,team:runner.team,
    time:f.tick/TICK_HZ,position:f.ball}))
  const sample = contacts(runner.id,frames,{events,radius:RADIUS})
  const {LeftFoot,LeftToeBase} = actor.joints
  let plant: Vector3 | undefined, landings = 0
  for (let i=0;i<=42;i++) {
    const time = i/(6*TICK_HZ)
    const p = {...initialWorld(motion).player,x:runner.speed*time,facing:0,phase:time,speed:runner.speed}
    p.weights.Idle = 0
    p.weights.Jog = 1
    actor.pose(p,undefined,sample(time,p,motion,mirror))
    if (soleHeight('Left',LeftFoot,LeftToeBase)>.003) {
      plant = undefined
      continue
    }
    const toe = new Vector3().setFromMatrixPosition(LeftToeBase.matrixWorld)
    if (plant) assert(toe.distanceTo(plant)<.004)
    else landings++
    plant ??= toe
  }
  assert(landings>=2)
})

test('a keeper widens the base one foot at a time without sliding the other sole', () => {
  const actor = player(), mirror = leftFooted(motion)
  const place = contacts('keeper',[],{events:[],radius:RADIUS})
  function pose(spread: number) {
    const p = {...initialWorld(motion).player, facing:.73, guard:1, spread}
    place(0,p,motion,mirror)
    actor.pose(p)
    return sides.map(side=>{
      const foot = actor.joints[side+'Foot'], toe = actor.joints[side+'ToeBase']
      return { position:new Vector3().setFromMatrixPosition(foot.matrixWorld), low:soleHeight(side,foot,toe) }
    })
  }
  const before = pose(0), after = pose(1)
  for (const [i,spread] of [.25,.75].entries()) {
    const feet = pose(spread), planted = 1-i
    assert(feet[i].low>.015)
    assert(Math.abs(feet[planted].low)<.002)
    assert(feet[planted].position.distanceTo((i ? after : before)[planted].position)<.002)
  }
})

test('a recorded zero bearing overrides cosmetic ball tracking', () => {
  const actor = player(), p = {...initialWorld(motion).player,facing:.8,gaze:0}
  actor.pose(p,{x:2,y:2})
  const head = actor.joints.Head.quaternion.clone()
  actor.pose(p,{x:1,y:-2})
  assert(head.angleTo(actor.joints.Head.quaternion)<1e-5)
  actor.pose({...p,gaze:.8},{x:1,y:-2})
  assert(head.angleTo(actor.joints.Head.quaternion)>.3)
})

test('a shoulder check follows the recorded horizontal bearing through a leaning sidestep', () => {
  const actor = player(), p = initialWorld(motion).player
  p.weights.Idle = 0
  p.weights.SideLeft = 1
  p.facing = Math.PI-.15
  p.speed = 4
  p.turnRate = 4
  function look(gaze: number) {
    actor.pose({...p,gaze})
    return new Vector3().setFromMatrixColumn(actor.joints.Head.matrixWorld,2)
  }
  for (const phase of [0,.25,.5,.75]) {
    p.phase = phase
    p.boots = sampleBoots(motion,p,false)
    const ahead = look(p.facing)
    for (const offset of [-1,1]) {
      const target = p.facing+offset
      const v = look(Math.atan2(Math.sin(target),Math.cos(target)))
      const alignment = (v.x*Math.cos(target)+v.z*Math.sin(target))/Math.hypot(v.x,v.z)
      assert(alignment>Math.cos(.16), 'the capture added a second look')
      assert(Math.abs(v.y-ahead.y)<.1, 'a horizontal check lifted or dropped the chin')
    }
  }
})

import init from '@mujoco/mujoco'
import wasm from '@mujoco/mujoco/mujoco.wasm?url'
import xml from '../../research/body/player.xml?raw'

const smooth = (phase: number) => {
  const u = Math.max(0, Math.min(1, phase))
  return u*u*(3-2*u)
}

export async function createPlayer() {
  const mj = await init({ locateFile: () => wasm })
  const model = mj.MjModel.from_xml_string(xml)
  const data = new mj.MjData(model)
  const body = (name: string) => mj.mj_name2id(model, mj.mjtObj.mjOBJ_BODY.value, name)
  const geom = (name: string) => mj.mj_name2id(model, mj.mjtObj.mjOBJ_GEOM.value, name)
  const root = body('pelvis'), chest = body('chest'), shoulder = body('right_upper_arm')
  const ground = geom('ground')
  const defaultPriority = model.geom_priority[ground]
  const groundPriority = 1+Math.max(...model.geom_priority)
  const friction = model.geom_friction.slice()
  const feet = ['left','right'].map(side => ({
    ankle: body(side+'_foot'), sole: geom(side+'_sole'),
    hip: mj.mj_name2id(model, mj.mjtObj.mjOBJ_JOINT.value, side+'_hip_roll') - 1,
    load: 0, slip: 0,
  }))
  const target = model.qpos0.slice(7)
  let start: number | undefined
  let sign = 0
  let recovery = false

  // Research replay only. The viewer keeps the offline policy unchanged.
  let tolerance = .08
  let placementGain = 0
  let pitch = 0
  function reset(enabled: boolean, grip: number | {ground:number}, gain = 0, deadband = .08) {
    tolerance = deadband
    placementGain = gain
    pitch = 0
    recovery = enabled
    start = undefined
    sign = 0
    target.set(model.qpos0.subarray(7))
    // The standing comparison changes only the floor, as in transfer/footing.py.
    // Other labs retain their original equal-priority friction settings.
    if (typeof grip==='number') {
      model.geom_priority[ground] = defaultPriority
      for (let i=0; i<model.ngeom; i++) model.geom_friction[3*i] = grip
    } else {
      model.geom_priority[ground] = groundPriority
      model.geom_friction.set(friction)
      model.geom_friction[3*ground] = grip.ground
    }
    mj.mj_resetData(model,data)
    mj.mj_forward(model,data)
    measure()
  }

  // Port of research/body/recovery.py. Only current kinematics drive the step.
  function adjustTargets() {
    mj.mj_subtreeVel(model,data)
    const com = data.subtree_com, v = data.subtree_linvel, i = 3*root
    const left = 3*feet[0].ankle, right = 3*feet[1].ankle
    if (start === undefined) {
      const capture = com[i+1] + v[i+1]*Math.sqrt(com[i+2]/-model.opt.gravity[2])
      if (data.xpos[right+1] < capture && capture < data.xpos[left+1]) return 0
      start = data.time
      sign = capture >= data.xpos[left+1] ? 1 : -1
    }
    const lead = feet[sign === 1 ? 0 : 1].hip
    const trail = feet[sign === 1 ? 1 : 0].hip
    const t = data.time - start
    const bend = .78*(smooth(t/.07)-smooth((t-.11)/.13))
    if (placementGain) {
      // Use the last solved load. Relax the correction after touchdown.
      const swing = feet[sign === 1 ? 0 : 1]
      const projected = com[i]+v[i]*Math.sqrt(com[i+2]/-model.opt.gravity[2])
      const miss = data.xpos[3*swing.ankle]-projected
      const excess = Math.sign(miss)*Math.max(0,Math.abs(miss)-tolerance)
      const desired = swing.load<20 && t<.32 ? Math.max(-.25,Math.min(.25,placementGain*excess)) : 0
      pitch += (desired-pitch)*model.opt.timestep/(desired === 0 ? .09 : .03)
    }
    const back = pitch + .10*(smooth((t-.08)/.08)-smooth((t-.22)/.13))
    const spread = sign*smooth(t/.10)
    const reach = .45*spread-sign*.25*smooth((t-.15)/.22)
    const level = -(2*data.qpos[4]+data.qpos[7+lead])
    target.set([reach,back-bend/2,bend,level,-back-bend/2],lead)
    target[trail] = -.20*spread
    target[trail+3] = .20*spread
    const error = com[i]-(data.xpos[left]+data.xpos[right])/2-.012
    return Math.max(-25,Math.min(40,250*error+120*v[i]))
  }

  // Elliptic cone: normal force followed by two tangent rows per contact.
  // Weight point speeds by normal load so a rolling sole is not a sliding sole.
  function measure(expectedGrip?: number) {
    let valid = true
    for (const foot of feet) foot.load = foot.slip = 0
    const contacts = data.contact
    const force = data.efc_force, velocity = data.efc_vel
    for (let i=0; i<data.ncon; i++) {
      const c = contacts.get(i)!
      const id = c.geom1 === ground ? c.geom2 : c.geom2 === ground ? c.geom1 : -1
      const row = c.efc_address
      if (expectedGrip!==undefined && row>=0 && feet.some(f=>f.sole===id)) {
        valid &&= c.dim>=3 && Math.abs(c.friction[0]-expectedGrip)<1e-9 && Number.isFinite(force[row])
      }
      c.delete()
      if (row < 0 || force[row] <= 0) continue
      for (const foot of feet) if (foot.sole === id) {
        foot.load += force[row]
        foot.slip += force[row]*Math.hypot(velocity[row+1],velocity[row+2])
      }
    }
    contacts.delete()
    for (const foot of feet) if (foot.load) foot.slip /= foot.load
    return valid
  }

  function control(keepStep?: (x:number,y:number,requested:boolean)=>boolean) {
    let correction = recovery ? adjustTargets() : 0
    if (recovery && keepStep) {
      // adjustTargets refreshed whole-body COM velocity at this physical tick.
      const v = data.subtree_linvel
      if (!keepStep(v[3*root],v[3*root+1],start!==undefined)) {
        recovery = false
        target.set(model.qpos0.subarray(7))
        correction = 0
      }
    }
    const { actuator_user: gains, actuator_ctrlrange: limits } = model
    const { qpos, qvel, ctrl } = data
    for (let i=0; i<model.nu; i++) {
      let torque = gains[2*i]*(target[i]-qpos[7+i])-gains[2*i+1]*qvel[6+i]
      if (i === feet[0].hip+4 || i === feet[1].hip+4) torque += correction
      ctrl[i] = Math.max(limits[2*i],Math.min(limits[2*i+1],torque))
    }
  }

  function step() {
    mj.mj_step1(model,data)
    control()
    mj.mj_step2(model,data)
    measure()
  }

  const momentum = new mj.DoubleBuffer(model.nv)
  const delta = new mj.DoubleBuffer(model.nv)
  function push(impulse: number, forward = 0) {
    mj.mj_forward(model, data)
    const point = data.xpos.slice(3*shoulder, 3*shoulder+3)
    momentum.GetView().fill(0)
    mj.mj_applyFT(model, data, [forward, impulse, 0], [0, 0, 0], Array.from(point), chest, momentum)
    mj.mj_solveM(model, data, delta, Array.from(momentum.GetView()))
    const dv = delta.GetView()
    for (let i = 0; i < model.nv; i++) data.qvel[i] += dv[i]
    mj.mj_forward(model, data)
    measure()
  }
  return { mj, model, data, chest, shoulder, feet, reset, push, step, control, measure,
    get lead() { return sign === 0 ? 'None' : sign > 0 ? 'Left' : 'Right' },
    get tilt() { return Math.acos(Math.min(1,Math.max(-1,data.xmat[9*chest+8])))*180/Math.PI },
  }
}

// Observe a single five-second window, including both endpoints.
export function observeRecovery(player: Awaited<ReturnType<typeof createPlayer>>) {
  const { model, data, feet } = player
  const dt = model.opt.timestep
  const count = Math.round(5/dt)
  const support = feet.map(()=>({slip:0, unloaded:0, reloaded:false, finalLoad:0}))
  const consecutive = feet.map(()=>0)
  let low=Infinity, peak=0, tail=0, speed=0, height=Infinity, effort=0, unsupported=0
  let ticks = 0
  const start = data.time
  let state = 'observing'

  // Called immediately after step2. Derived frames and constraint rows
  // still describe the pose before integration, as do z and v.
  function sample(z: number, v: number) {
    low = Math.min(low,z)
    peak = Math.max(peak,player.tilt)
    if (ticks>=count-Math.round(.5/dt)) {
      tail = Math.max(tail,player.tilt)
      speed = Math.max(speed,v)
      height = Math.min(height,z)
    }
    if (ticks++ === count) {
      if (Math.abs(data.time-start-5)>1e-8 || !Number.isFinite(effort+low+peak+speed))
        throw Error('Simulation diverged')
      state = low<.65 ? 'fell' : tail<=8 && height>=.85 && speed<=.2 ? 'stable' : 'moving'
      return
    }
    for (const torque of data.actuator_force) effort += torque*torque
    if (low<.65) return
    if (feet.every(f=>f.load<20)) unsupported += dt
    feet.forEach(({load,slip},j)=>{
      const foot = support[j]
      if (load<20) {
        foot.unloaded += dt
        consecutive[j]++
      } else {
        foot.slip += slip*dt
        if (consecutive[j]*dt>=.04) foot.reloaded = true
        consecutive[j] = 0
      }
      foot.finalLoad = load
    })
  }
  function advance() {
    if (ticks>count) return player.step()
    const z = data.qpos[2], v = Math.hypot(...data.qvel.subarray(0,3))
    player.step()
    sample(z,v)
    if (ticks === count) {
      player.mj.mj_step1(model,data)
      sample(data.qpos[2],Math.hypot(...data.qvel.subarray(0,3)))
    }
  }
  return {advance,count,get result() {
    return {state,lead:player.lead,low,peak,tail,height,speed,
      rms:Math.sqrt(effort/(Math.max(1,Math.min(count,ticks))*model.nu)),unsupported,support}
  }}
}

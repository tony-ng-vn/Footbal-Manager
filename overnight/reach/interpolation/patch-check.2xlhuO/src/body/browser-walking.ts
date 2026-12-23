// Flat-floor pilot from research/human-motion/walking-pilot/pilot.py.
// Task rows: horizontal COM, pelvis height and attitude, 15 upper-body
// hinges, then position and attitude of each ankle. SI units, row major.
import type { createPlayer } from './browser-recovery.ts'

type Player = Awaited<ReturnType<typeof createPlayer>>
const dt = .002, period = .72, swing = .60, size = 33, steps = 6
export const command = .45, start = 1.6
const firstSwing = Math.round(start/dt), stride = Math.round(period/dt), transfer = Math.round(swing/dt)
const stopTick = firstSwing+(steps-1)*stride+transfer, observation = Math.round(2.5/dt)
export const stop = stopTick*dt, ticks = stopTick+observation
// Held-out cue times from stopping/stop.py. Intervening ticks are exploratory.
export const cueTicks = [1568,1842,2039,2503,2592] as const
export type StopMode = 'now' | 'wait'
type Cue = {
  mode: StopMode | 'scheduled'
  tick: number
  loads: number[]
  x: number
  dx: number
  delay: number | null
  foot: number | null
  load: number | null
  settled: number | null
}
const smooth = (phase: number) => {
  const u = Math.max(0,Math.min(1,phase))
  return u*u*u*(10+u*(-15+6*u))
}

function gradient(values: Float64Array) {
  const result = new Float64Array(values.length)
  for (let j=0; j<ticks; j++) {
    const lo = Math.max(j-1,0), hi = Math.min(j+1,ticks-1)
    for (let i=0; i<size; i++)
      result[j*size+i] = (values[hi*size+i]-values[lo*size+i])/((hi-lo)*dt)
  }
  return result
}

function plan(x0: number, lead: number, count: number) {
  const p = new Float64Array(ticks*size)
  const weight = new Float64Array(ticks).fill(.5)
  for (let j=0; j<ticks; j++) {
    const h = size*j
    p[h+22] = .115
    p[h+28] = -.115
    p[h+23] = p[h+29] = .09
  }
  // The final swing brings the trailing ankle level with the leading one.
  for (let k=0; k<=count; k++) {
    const side = (k+lead)%2, row = 21+6*side
    const shift = side-weight[ticks-1]
    const reach = Math.min(k+1,count)*period*command-p[(ticks-1)*size+row]
    for (let j=0; j<ticks; j++) {
      const u = j*dt-start-k*period
      weight[j] += shift*smooth(1+u/(period-swing))
      p[j*size+row] += reach*smooth(u/swing)
      p[j*size+row+2] += .035*smooth(1-Math.abs(2*u/swing-1))
    }
  }
  const center = .5-weight[ticks-1]
  for (let j=0; j<ticks; j++) {
    const h = j*size, t = j*dt
    weight[j] += center*smooth((t-start-count*period-swing)/.26)
    for (let i=h; i<h+2; i++) p[i] = p[i+27]+weight[j]*(p[i+21]-p[i+27])
    p[h] += x0+.012*smooth(t/.9)
    p[h+2] = .969999-.05*smooth(t/.9)
  }
  // Bounded pendulum solution for the horizontal COM reference.
  const a = Math.exp(-dt*Math.sqrt(9.81/.97))
  for (const direction of [-1,1]) {
    const delta = direction*size
    for (let h=direction<0 ? p.length-2*size : size; h>=0 && h<p.length; h+=delta)
      for (let i=h; i<h+2; i++) p[i] += a*(p[i-delta]-p[i])
  }
  const v = gradient(p)
  return {p,v,acc:gradient(v),weight}
}

// In-place Gaussian elimination with partial pivoting for both square systems.
function solve(matrix: Float64Array, rhs: Float64Array) {
  const n = rhs.length
  for (let k=0; k<n; k++) {
    let pivot = k
    for (let i=k+1; i<n; i++)
      if (Math.abs(matrix[i*n+k])>Math.abs(matrix[pivot*n+k])) pivot = i
    if (Math.abs(matrix[pivot*n+k])<1e-12) return false
    if (pivot!==k) {
      for (let j=k; j<n; j++) {
        const tmp = matrix[k*n+j]
        matrix[k*n+j] = matrix[pivot*n+j]
        matrix[pivot*n+j] = tmp
      }
      const tmp = rhs[k]
      rhs[k] = rhs[pivot]
      rhs[pivot] = tmp
    }
    for (let i=k+1; i<n; i++) {
      const ratio = matrix[i*n+k]/matrix[k*n+k]
      if (!ratio) continue
      for (let j=k+1; j<n; j++) matrix[i*n+j] -= ratio*matrix[k*n+j]
      rhs[i] -= ratio*rhs[k]
    }
  }
  for (let i=n-1; i>=0; i--) {
    for (let j=i+1; j<n; j++) rhs[i] -= matrix[i*n+j]*rhs[j]
    rhs[i] /= matrix[i*n+i]
  }
  return true
}

export function createWalker(player: Player) {
  const { mj,model,data,feet } = player
  const root = mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,'pelvis')
  if (model.nv!==size || model.nu!==27 || model.opt.timestep!==dt ||
      mj.mj_name2id(model,mj.mjtObj.mjOBJ_GEOM.value,'ground')!==0)
    throw Error('Walking requires the 27-motor pilot body')
  // Allocate scratch space once for the lifetime of this player.
  const linear = new mj.DoubleBuffer(3*size), angular = new mj.DoubleBuffer(3*size)
  const mass = new mj.DoubleBuffer(size)
  const J = new Float64Array(size*size), old = J.slice(), matrix = J.slice()
  const q = new Float64Array(size), dd = q.slice()
  const gain = q.slice().fill(6).fill(16,2).fill(18,3).fill(24,6).fill(40,21)
  const base = new Float64Array(36), wrench = new Float64Array(6)
  let targets: ReturnType<typeof plan>
  let x0 = 0, lead = 0, scheduled = true, end = ticks, balanced = 0
  let cue: Cue | undefined
  const loads = [0,0]
  let tick = 0, state = '', clipTicks = 0, other = 0
  let height = Infinity, speed = 0, tilt = 0

  function reset(first: number, automatic = true) {
    x0 = data.subtree_com[3*root]
    lead = first
    scheduled = automatic
    targets = plan(x0,lead,2*steps)
    cue = undefined
    end = ticks
    balanced = 0
    loads.fill(0)
    tick = clipTicks = other = speed = tilt = 0
    height = Infinity
    state = ''
    J.fill(0)
    for (let i=0; i<size; i++) J[i*size+i] = 1
  }

  function canStop() {
    return !state && !cue && tick>=cueTicks[0] && tick<=cueTicks[cueTicks.length-1]
  }

  function signal(mode: Cue['mode']) {
    cue = {mode,tick,loads:loads.slice(),x:data.qpos[0],dx:0,delay:null,foot:null,load:null,settled:null}
    end = tick+observation
  }

  function requestStop(mode: StopMode) {
    if (!canStop()) return false
    signal(mode)
    return true
  }

  // The controller only receives the cue when it arrives. A missed transfer
  // commits the next stride. Test the previous solved load, never a target.
  function updatePlan() {
    if (!cue && scheduled && tick===stopTick) signal('scheduled')
    if (!cue || cue.delay!==null) return
    const k = Math.floor((tick-firstSwing)/stride)
    const foot = (lead+k)%2
    const since = tick-firstSwing-k*stride-transfer
    if (cue.mode==='wait' && (since<0 || since>Math.round(.08/dt) || loads[foot]<100)) return
    targets = plan(x0,lead,k+1)
    cue.delay = (tick-cue.tick)*dt
    cue.foot = foot
    cue.load = loads[foot]
  }

  function attitude(row: number, body: number, r: Float64Array) {
    const i = body*9
    q[row] = .5*(r[i+7]-r[i+5])
    q[row+1] = .5*(r[i+2]-r[i+6])
    q[row+2] = .5*(r[i+3]-r[i+1])
  }

  function control() {
    const {p,v,acc,weight} = targets
    const {qpos,qvel,xpos,xmat,subtree_com,ctrl,qfrc_bias,qfrc_passive} = data
    old.set(J)
    mj.mj_jacSubtreeCom(model,data,linear,root)
    J.set(linear.GetView().subarray(0,2*size))
    for (let i=0; i<3; i++) for (let j=0; j<3; j++)
      J[(3+i)*size+3+j] = xmat[9*root+3*i+j]
    q.set(subtree_com.subarray(3*root,3*root+2))
    q[2] = qpos[2]
    attitude(3,root,xmat)
    q.set(qpos.subarray(7,22),6)
    for (let i=0; i<2; i++) {
      const b = feet[i].ankle, h = 21+6*i
      const point = xpos.subarray(3*b,3*b+3)
      mj.mj_jac(model,data,linear,angular,Array.from(point),b)
      J.set(linear.GetView(),h*size)
      J.set(angular.GetView(),(h+3)*size)
      q.set(point,h)
      attitude(h+3,b,xmat)
    }
    // Solve J * ddq = task acceleration - Jdot * dq.
    for (let i=0; i<size; i++) {
      let velocity = 0, drift = 0
      for (let j=0; j<size; j++) {
        const k = i*size+j
        velocity += J[k]*qvel[j]
        drift += (J[k]-old[k])*qvel[j]
      }
      const h = tick*size+i
      dd[i] = acc[h]+gain[i]*(gain[i]*(p[h]-q[i])+2*(v[h]-velocity))-drift/dt
    }
    matrix.set(J)
    if (!solve(matrix,dd)) return false
    mj.mj_mulM(model,data,mass,Array.from(dd))
    const tau = mass.GetView()
    for (let i=0; i<size; i++) tau[i] += qfrc_bias[i]-qfrc_passive[i]

    // Remove the virtual support wrench. Only bounded hinge torques go to MuJoCo.
    const w = weight[tick]
    for (let i=0; i<6; i++) for (let j=0; j<size; j++) {
      const k = j*6+i
      matrix[k] = w*J[(21+i)*size+j]+(1-w)*J[(27+i)*size+j]
      if (j<6) base[k] = matrix[k]
    }
    wrench.set(tau.subarray(0,6))
    if (!solve(base,wrench)) return false
    const limits = model.actuator_ctrlrange
    let clipped = false
    for (let j=6; j<size; j++) {
      let torque = tau[j]
      for (let i=0; i<6; i++) torque -= matrix[j*6+i]*wrench[i]
      if (!Number.isFinite(torque)) return false
      const motor = j-6
      ctrl[motor] = Math.max(limits[2*motor],Math.min(limits[2*motor+1],torque))
      if (ctrl[motor]!==torque) clipped = true
    }
    if (clipped) clipTicks++
    return true
  }

  function step() {
    if (state) return
    mj.mj_step1(model,data)
    updatePlan()
    const x = data.qpos[0], z = data.qpos[2]
    const v = Math.hypot(data.qvel[0],data.qvel[1],data.qvel[2])
    if (tick>=end-250) {
      height = Math.min(height,z)
      speed = Math.max(speed,v)
      tilt = Math.max(tilt,player.tilt)
    }
    if (!control()) {
      state = 'Diverged'
      return
    }
    mj.mj_step2(model,data)
    // Use the solved elliptic contact rows, including loads below 20 N.
    for (const foot of feet) foot.load = foot.slip = 0
    const contacts = data.contact, force = data.efc_force, velocity = data.efc_vel
    for (let i=0; i<data.ncon; i++) {
      const c = contacts.get(i)!
      const g = c.geom1===0 ? c.geom2 : c.geom2===0 ? c.geom1 : -1
      const a = c.efc_address
      c.delete()
      if (g<0 || a<0 || force[a]<=0) continue
      const foot = feet.find(f=>f.sole===g)
      if (!foot) { other++; continue }
      foot.load += force[a]
      foot.slip += force[a]*Math.hypot(velocity[a+1],velocity[a+2])
    }
    contacts.delete()
    for (const foot of feet) if (foot.load) foot.slip /= foot.load
    loads[0] = feet[0].load
    loads[1] = feet[1].load
    if (cue) {
      cue.dx = x-cue.x
      balanced = v<=.05 && z>=.85 && player.tilt<=8 && Math.min(...loads)>=100 ? balanced+1 : 0
    }
    tick++
    if (Math.abs(data.time-tick*dt)>1e-7 || !Number.isFinite(data.qpos[2])) state = 'Diverged'
    else if (z<.65) state = 'Fell'
    else if (tick===end) {
      if (cue && balanced>=250) cue.settled = (observation-balanced)*dt
      if (!cue) state = 'Continued'
      else if (cue.mode==='scheduled') state = height>=.85 && speed<=.2 && tilt<=8 ? 'Stable' : 'Moving'
      else state = cue.settled===null ? 'Unconfirmed' : 'Settled'
    }
  }
  return {reset,step,requestStop,canStop,get cue(){return cue},get tick(){return tick},
    get state(){return state},get clipTicks(){return clipTicks},
    get other(){return other},get tail(){return [height,speed,tilt]}}
}

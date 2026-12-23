// Single-push comparison from research/human-motion/trailing-pilot/step-choice.
// Only the trial driver knows the disturbance. The selector sees velocity and
// the original recovery controller's request, including on the request tick.
import type { createPlayer } from './browser-recovery.ts'

type Player = Awaited<ReturnType<typeof createPlayer>>
type Arm = 'choice' | 'step' | 'fixed'
type Trace = (state: Float64Array, integrated: boolean) => void
export const examples = [
  {id:8, name:'Backward diagonal', left:23.6, back:7, ms:428},
  {id:3, name:'Lateral', left:28.6, back:0, ms:446},
  {id:10, name:'Stronger diagonal', left:26.6, back:10, ms:512},
  {id:0, name:'Quiet', left:0, back:0, ms:334},
]

export function createStepSelector() {
  const lateral = new Float64Array(30), forward = new Float64Array(30)
  let samples = 0
  let decision: {maxY:number,minX:number,stay:boolean} | undefined
  function keepStep(x: number, y: number, requested: boolean) {
    if (!decision) {
      const i = samples++ % lateral.length
      lateral[i] = Math.abs(y)
      forward[i] = x
      if (requested) {
        const maxY = Math.max(...lateral.subarray(0,samples))
        const minX = Math.min(...forward.subarray(0,samples))
        decision = {maxY,minX,stay:maxY<=.36 && minX<=-.03}
      }
    }
    return !decision?.stay
  }
  return {keepStep,get decision(){return decision}}
}

export function createChoiceTrial(player: Player) {
  const {mj,model,data,feet} = player
  const dt = model.opt.timestep
  if (dt!==.002) throw Error('Step or stay requires 500 Hz')
  const spec = mj.mjtState.mjSTATE_INTEGRATION.value
  const snapshot = new mj.DoubleBuffer(mj.mj_stateSize(model,spec))
  // MjData owns this live vector in WASM 4.2. Its get() returns owned copies.
  const warnings = data.warning
  let choice = createStepSelector(), input = examples[0], grip = .85, arm: Arm = 'choice'
  let tick = 0, onset = 0, lowLoadMs = 0, peak = 0
  let at: number | undefined, good = true, outcomes = '', invalid = ''

  function reset(mode: Arm, example: typeof input, mu: number) {
    arm = mode
    input = example
    grip = mu
    choice = createStepSelector()
    tick = lowLoadMs = peak = 0
    onset = input.ms/2
    at = undefined
    good = true
    outcomes = invalid = ''
    player.reset(arm!=='fixed',{ground:grip})
  }

  function check(trace: Trace | undefined, integrated: boolean) {
    if (Math.abs(data.time-tick*dt)>1e-9 || !Number.isFinite(data.time)) return 'clock reset'
    let count = 0
    for (let i=0;i<warnings.size();i++) {
      const warning = warnings.get(i)!
      count += warning.number
      warning.delete()
    }
    if (count) return 'MuJoCo warning'
    mj.mj_getState(model,data,snapshot,spec)
    const state = snapshot.GetView()
    if (!state.every(Number.isFinite) || !data.qacc.every(Number.isFinite)) return 'nonfinite state'
    trace?.(state,integrated)
    return ''
  }

  // The final sample at 8 s and the first fall have no following step2.
  function sample(trace?: Trace) {
    mj.mj_step1(model,data)
    invalid = check(trace,false)
    if (invalid) return
    const i = tick-onset
    if (data.qpos[2]<.65) {
      if (i<=0) invalid = 'initial fall'
      else outcomes = outcomes.padEnd(2,'F')
      return
    }
    if ((i>=2250 && i<=2500) || i>=3750) {
      good &&= player.tilt<=8 && data.qpos[2]>=.85 && Math.hypot(...data.qvel.subarray(0,3))<=.2
    }
    if (i===2500 || i===4000) {
      outcomes += good ? 'S' : 'M'
      good = true
    }
  }

  function advance(trace?: Trace) {
    if (invalid || outcomes.length===2) return
    const i = tick-onset
    if (i===0 && input.left) player.push(input.left,-input.back)
    sample(trace)
    if (invalid || outcomes.endsWith('F')) return
    player.control(arm==='choice' ? choice.keepStep : undefined)
    if (at===undefined && player.lead!=='None') at = 2*i
    mj.mj_step2(model,data)
    tick++
    invalid = check(trace,true)
    if (invalid) return
    const torque = data.actuator_force, limits = model.actuator_ctrlrange
    for (let j=0;j<model.nu;j++) peak = Math.max(peak,Math.abs(torque[j])/limits[2*j+1])
    if (!(peak<=1)) { invalid = 'motor torque'; return }
    if (!player.measure(grip) || feet.some(f=>!Number.isFinite(f.load+f.slip))) {
      invalid = 'sole contact'
      return
    }
    if (i>=0 && feet[0].load+feet[1].load<20) lowLoadMs += 2
    if (tick-onset===4000) sample(trace)
  }
  return {reset,advance,get done(){return !!invalid || outcomes.length===2},
    get result() {
      return {arm,input,grip,elapsed:2*(tick-onset),decision:choice.decision,at,
        lowLoadMs,peak,outcomes,invalid}
    }}
}

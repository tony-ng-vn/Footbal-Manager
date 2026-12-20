// One decision per approach. Exactly the same inputs as fit.py.
import { gain, readPass, strikeEstimate, type Forecast } from '../../../src/pass-forecast.ts'
import { decisionTicks, OFFSET, type Observation } from '../../../src/possession.ts'
import { timingInput } from '../../../src/stopping.ts'
import { TICK_HZ } from '../../../src/types.ts'
import strength from './results/power.json' with { type:'json' }
import timing from '../stopping/results/policy.json' with { type:'json' }

export function powerReader() {
  const reader = readPass(timing as Forecast)
  let opening:number[] | undefined
  let selected:number | undefined
  function shouldStart(seen:Observation) {
    const x = timingInput(seen)
    opening ??= x
    const decision = reader.look(x)
    if (!decision.go) return false
    const [length,d,along,across,vx,vy] = x.map((n,i)=>n*[20,3,20,8,6,6][i])
    const {run,speed} = strikeEstimate(timing.pace,d)
    const depth = along*(1-OFFSET/Math.hypot(along,across)) + vx*run
    const offset = (pace:number) => across+vy*(run+depth/(pace-vx))
    const normal = offset(speed)
    const input = [...opening,...x,decisionTicks[decision.index]/TICK_HZ]
    const scores = strength.speeds.map((swing,i)=>{
      if (!i) return 0
      const pace = speed*swing/strength.speeds[0]
      const gap = offset(pace)
      return gain(strength,[...input,swing,gap,normal,Math.abs(gap),Math.abs(normal),length/pace])
    })
    selected = scores.indexOf(Math.max(...scores))
    return true
  }
  return {shouldStart, get selected(){ return selected },
    get swing(){ return selected === undefined ? undefined : strength.speeds[selected] }}
}

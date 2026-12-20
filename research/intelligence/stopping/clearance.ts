// An auxiliary training measurement from the physical replay. Measures signed
// distance across the relative path when the defender and pass draw level.
// No such trajectory is available at decision time.
import { recordPossession, decisionTicks, OFFSET, type Sample } from '../../../src/possession.ts'
import { passStart,passOptions } from '../../../src/pass-scenarios.ts'
import { writeFileSync, mkdirSync } from 'node:fs'
import { TICK_HZ } from '../../../src/types.ts'
import { trainingRuns, timingInput } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'

type XY = { x:number, y:number }
function separation(samples:Sample[]) {
  const final = samples.at(-1)!
  const [kick, block] = final.touches
  if (kick?.player !== 'home-8' || kick.action !== 'pass') return null
  const { ball,players } = samples[0].frame
  const mate = players.find(p => p.id === 'home-7')!
  const rival = players.find(p => p.id === 'away-3')!
  const dx = mate.x - ball.x, dy = mate.y - ball.y
  const sign = Math.sign(dx*(rival.y-ball.y) - dy*(rival.x-ball.x)) || 1
  const foot = (i:number) => {
    const p = samples[i].frame.players.find(p => p.id === rival.id)!
    return {x:p.x + OFFSET*Math.cos(p.facing),y:p.y + OFFSET*Math.sin(p.facing)}
  }
  const sub = (a:XY,b:XY) => ({x:a.x-b.x, y:a.y-b.y})
  const relative = (i:number) => sub(foot(i),samples[i].frame.ball)
  const start = Math.floor(kick.time*TICK_HZ)
  const f0 = foot(start), f1 = foot(start+1)
  const u = kick.time*TICK_HZ-start
  let a = sub({x:f0.x+u*(f1.x-f0.x),y:f0.y+u*(f1.y-f0.y)},kick.position)
  for (let i=start+1; i<samples.length; i++) {
    const touched = block?.player === rival.id && i/TICK_HZ >= block.time
    // For a block, use the exact point of impact and the approach direction.
    // For a miss, interpolate the relative path across adjacent pre/post frames.
    const b = touched ? sub(block.foot,block.position) : relative(i)
    if (touched || dx*b.x+dy*b.y <= 0) {
      const d = sub(a,b)
      const length = Math.hypot(d.x,d.y)
      return length > 1e-9 ? sign * (d.x*a.y - d.y*a.x) / length : null
    }
    a = b
  }
  return null
}
const extra = process.argv[4] === '--intermediate'
const runs = extra ? [2,6,10,14] : trainingRuns
function measure(seed:number) {
  const start = passStart(seed)
  let x:number[] = []
  const speeds:number[][] = []
  const shots = runs.map(run => decisionTicks.map(tick => {
    const samples = recordPossession(start, passOptions(tick,run))
    if (!x.length) x = timingInput(samples[0].decisions.find(d=>d.seen.self.id==='home-8')!.seen)
    if (extra && tick === decisionTicks.at(-1)) {
      speeds.push(decisionTicks.map(t => {
        const seen = samples[t].decisions.find(d=>d.seen.self.id==='home-8')!.seen
        const v = timingInput(seen)
        return Math.hypot(v[4],v[5])
      }))
    }
    const o = outcome(samples.at(-1)!)
    return [separation(samples),Number(o.received),Number(o.clean)]
  }))
  return extra ? {seed,x,shots,speeds} : {seed,x,shots}
}
const first = Number(process.argv[2]), count = Number(process.argv[3])
if (!Number.isInteger(first) || !Number.isInteger(count) || count<1) throw new Error('Expected first and count')
const start = performance.now()
const rows = Array.from({length:count},(_,i)=>measure(first+i))
mkdirSync('artifacts/stopping/clearance',{recursive:true})
writeFileSync('artifacts/stopping/clearance/' + first + (extra ? '-intermediate' : '') + '.json',JSON.stringify(rows)+'\n')
console.log(first,count,'seconds',(performance.now()-start)/1000)

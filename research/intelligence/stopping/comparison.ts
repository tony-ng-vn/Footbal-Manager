import { rng } from '../../../src/random.ts'

// Same independent stream as defenseFor, midway between the practiced durations.
export function intermediateFor(seed: number) {
  return [2, 6, 10, 14][Math.floor(rng(seed ^ 0xbf486821)() * 4)]
}

const mean = (a:number[]) => a.reduce((s,v)=>s+v,0)/a.length
const round = (v:number) => Math.round(1e6*v)/1e6

// Conditional two-sided sign test on continuous independent openings with
// discordant binary outcomes. Never use this for five linked copies.
function exact(wins:number, losses:number) {
  const n = wins+losses
  let p = 2**(-n), sum = p
  for (let k=1; k<=Math.min(wins,losses); k++) {
    p *= (n-k+1)/k
    sum += p
  }
  return Math.min(1,2*sum)
}
export function compare(a:boolean[],b:boolean[],copies:number) {
  if (a.length !== b.length || !a.length || !Number.isInteger(copies) || copies < 1 || a.length % copies) {
    throw new RangeError('Expected equal samples in complete groups of paired openings')
  }
  let wins=0, losses=0
  const values = a.map((hit,i) => {
    if (hit && !b[i]) wins++
    if (b[i] && !hit) losses++
    return Number(hit)-Number(b[i])
  })
  const groups = Array.from({length:values.length/copies},(_,i)=>mean(values.slice(i*copies,(i+1)*copies)))
  const delta = mean(groups)
  const se = Math.sqrt(mean(groups.map(v=>(v-delta)**2))/(groups.length-1))
  return {wins,losses,delta:round(delta),ci95:se ? [round(delta-1.96*se),round(delta+1.96*se)] : null,
    p:copies === 1 && wins+losses<1024 ? exact(wins,losses) : null}
}

// Run the frozen TS policy inside the actual possession loop on untouched starts.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { decisionTicks, finishPossession } from '../../../src/possession.ts'
import { timingInput, trainingRuns } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { decide, type Frozen } from './policies.ts'

type Row = { seed:number, run:number, x:number[][], outcomes:ReturnType<typeof outcome>[] }
const file = (name:string) => readFileSync('research/intelligence/stopping/results/' + name + '.json')
const raw = file('policy')
assert.equal(createHash('sha256').update(raw).digest('hex'),'875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125')
const policy: Forecast = JSON.parse(raw.toString())
const { repeated } = (JSON.parse(file('frozen').toString()) as Frozen).models
const dir = 'artifacts/stopping/confirmation/'
const mean = (a:number[]) => a.reduce((s,v)=>s+v,0)/a.length
const round = (v:number) => Math.round(1e6*v)/1e6
const load = (first:number): Row[] => JSON.parse(readFileSync(dir+first+'.json','utf8'))

function play(row:Row, long:boolean) {
  const reader = readPass(policy)
  let selected = -1, initial = -1
  const end = finishPossession(passStart(row.seed,false,long),{
    ...passOptions(0,row.run),
    shouldStart(seen) {
      const x = timingInput(seen)
      const decision = reader.look(x)
      // A recording can verify the sighting only after the decision.
      assert.deepEqual(x,row.x[decision.index])
      if (!decision.index) initial = decision.start
      if (decision.go) selected = decision.index
      return decision.go
    },
  })
  assert.ok(selected >= 0 && initial >= 0)
  assert.deepEqual(outcome(end),row.outcomes[selected])
  return { now:0, wait:1, original:decide(repeated,row.x), opening:initial, adaptive:selected }
}
type Choice = ReturnType<typeof play>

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
function compare(a:boolean[],b:boolean[],copies:number) {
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

function summarize(rows:Row[], choices:Choice[], copies:number) {
  const hits = (k:keyof Choice) => rows.map((r,i)=>r.outcomes[choices[i][k]].received)
  const now = hits('now')
  const multi = rows.map(row => !row.outcomes[0].received && !row.outcomes[1].received && row.outcomes.some(o=>o.received))
  const details = (k:keyof Choice) => {
    const slots = choices.map(r=>r[k])
    const trials = rows.map((r,i)=>r.outcomes[slots[i]])
    const kick = trials.flatMap(o => o.kickTime===null ? [] : [o.kickTime])
    return {received:trials.filter(o=>o.received).length, clean:trials.filter(o=>o.clean).length,
      retained:trials.filter(o=>o.retained).length, defender:trials.filter(o=>o.intercepted).length,
      loose:trials.filter(o=>o.loose).length, delayed:slots.filter(Boolean).length, kicks:kick.length,
      histogram:decisionTicks.map((_,i)=>slots.filter(t=>t===i).length),
      startSeconds:round(mean(slots.map(i=>decisionTicks[i]))/TICK_HZ), kickSeconds:round(mean(kick)),
      rescuedMulti:trials.filter((o,i)=>multi[i] && o.received).length, vsNow:compare(hits(k),now,copies)}
  }
  return { n:rows.length, independent:rows.length/copies,
    rescuable:rows.filter((r,i)=>!now[i] && r.outcomes.some(o=>o.received)).length, multi:multi.filter(Boolean).length,
    now:details('now'),wait:details('wait'),original:details('original'),opening:details('opening'),adaptive:details('adaptive'),
    revised:choices.filter(c=>c.opening!==c.adaptive).length,
    vsOpening:compare(hits('adaptive'),hits('opening'),copies),
    cleanGain:compare(rows.map((r,i)=>r.outcomes[choices[i].adaptive].clean),rows.map(r=>r.outcomes[0].clean),copies) }
}
const group = process.argv[2]
const starts:Record<string,number[]> = {
  primary:[200000,202000,204000,206000], intermediate:[210000], long:[220000], matched:[230000],
}
assert(Object.hasOwn(starts,group))
const rows = starts[group].flatMap(load)
const copies = group==='matched' ? 5 : 1
assert.equal(rows.length,group==='primary' ? 8000 : group==='matched' ? 4000 : 2000)
for (let i=0; i<rows.length; i++) {
  assert.equal(rows[i].seed,starts[group][0]+Math.floor(i/copies))
  if (copies>1) assert.equal(rows[i].run,trainingRuns[i%copies])
}
const choices = rows.map(r=>play(r,group==='long'))
const result = summarize(rows,choices,copies)
const byRun = group==='matched' ? trainingRuns.map(run=>{
  const inRun = (_:unknown,i:number)=>rows[i].run===run
  return {run,...summarize(rows.filter(inRun),choices.filter(inRun),1)}
}) : undefined
writeFileSync(dir+group+'.json', JSON.stringify({...result,byRun})+'\n')
console.log(group,'now',result.now.received,'waiting opportunities',result.rescuable,
  'adaptive',result.adaptive.received,result.adaptive.vsNow,'vs opening',result.vsOpening)

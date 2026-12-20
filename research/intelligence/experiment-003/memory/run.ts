import assert from 'node:assert/strict'
import { createHash, hash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { defenseFor } from '../../../../src/stopping.ts'
import { fit, forecast, horizons, learned, simple, type Point, type Method } from './memory.ts'
import { trial, lastLook, type Trial } from './trial.ts'

const start = performance.now(), cpu = process.cpuUsage()
const methods = [...simple, ...learned]
const mean = (xs:number[]) => xs.reduce((s,x) => s+x, 0) / xs.length
const distance = (a:Point,b:Point) => Math.hypot(a[0]-b[0], a[1]-b[1])
const each = <T>(f:(m:Method) => T) => Object.fromEntries(methods.map(m => [m,f(m)])) as Record<Method,T>
const source = createHash('sha256')
for (const name of ['protocol.md', 'run.ts', 'memory.ts', 'trial.ts', ...[
  'timing-traces', 'stopping', 'possession', 'pass-model', 'pass-scenarios', 'random',
  'types', 'physics/types', 'physics/shot', 'physics/strike', 'physics/motion',
].map(s => '../../../../src/' + s + '.ts')]) source.update(readFileSync(new URL(name, import.meta.url)))
const fingerprint = source.digest('hex')
const file = (name:string) => new URL(name + '.json', import.meta.url)
const read = (name:string) => readFileSync(file(name), 'utf8')

function save(name:string, value:object) {
  const text = JSON.stringify({fingerprint, ...value}, (_,v) => {
    if (typeof v !== 'number') return v
    assert.ok(Number.isFinite(v))
    return Number(v.toFixed(10))
  }, 2).replace(/\[[\s\d.e+,-]+\]/g, a => a.replace(/\s/g, '').replaceAll(',', ', ')) + '\n'
  if (existsSync(file(name))) assert.equal(read(name), text, 'Refusing to replace ' + name)
  else writeFileSync(file(name), text, {flag:'wx'})
  console.log(name, 'sha256', hash('sha256', text))
}

function collect(first:number, n:number, unseen = false) {
  return Array.from({length:n}, (_,i) => trial(first+i, unseen ? 2*(i%8)+1 : defenseFor(first+i)))
}

function outcomes(rows:Trial[]) {
  const times = rows.flatMap(r => r.kickTime === null ? [] : [r.kickTime])
  return {n:rows.length, received:rows.filter(r => r.received).length, kicks:times.length,
    kickSeconds:[Math.min(...times), mean(times), Math.max(...times)]}
}

// Each column contains one error per independent opening at the same horizon.
function errors(rows:Trial[], method:Method, weights?:number[][]) {
  const columns = horizons.map(() => [] as number[])
  for (const {seen, truth} of rows) {
    const belief = forecast(method, seen, weights)
    belief.forEach((p,i) => columns[i].push(distance(p, truth[i])))
  }
  return columns
}

function pilot() {
  const rows = collect(3200000, 200)
  const baseline = Object.fromEntries(simple.map(m => [m, errors(rows,m).map(mean)]))
  const separation = rows.map((_,i) => {
    const a = trial(3200000+i,8), b = trial(3200000+i,16)
    assert.deepEqual(a.seen, b.seen)
    return distance(a.truth.at(-1)!, b.truth.at(-1)!)
  })
  assert.ok(baseline.hold.at(-1)! >= 0.05)
  return {actual:outcomes(rows), baseline, separationM:mean(separation),
    pairFloorM:mean(separation)/2, mixtureFloorM:mean(separation)/5}
}

function train() {
  assert.equal(JSON.parse(read('pilot')).fingerprint, fingerprint, 'Run the pilot first')
  const rows = collect(3210000, 4000), validation = collect(3220000, 1000)
  const models = each(m => {
    const weights = m === 'hold' || m === 'drift' || m === 'coast' ? undefined :
      fit(m, rows).map(row => row.map(v => Number(v.toFixed(10))))
    const e = errors(validation, m, weights)
    const radius = e.map(xs => xs.sort((a,b) => a-b)[Math.ceil(0.9*(xs.length+1))-1])
    return {weights, radius, validationM:e.map(mean)}
  })
  return {training:outcomes(rows), validation:outcomes(validation), models}
}

function paired(base:number[], candidate:number[]) {
  const differences = base.map((e,i) => e - candidate[i])
  const gain = mean(differences)
  const half = 1.96 * Math.sqrt(mean(differences.map(d => (d-gain)**2))/(differences.length-1))
  return {gain, ci95:[gain-half, gain+half]}
}

function evaluate(rows:Trial[], models:ReturnType<typeof train>['models']) {
  const e = each(m => errors(rows,m,models[m].weights))
  const last = each(m => e[m].at(-1)!)
  const pairs: [Method,Method][] = [
    ['one','two'], ['two','three'], ['exact','trace'], ['two','exact'],
    ['hold','drift'], ['drift','two'], ['coast','exact'], ['coast','two'],
  ]
  function group(ended:boolean) {
    const ids = rows.flatMap((r,i) => (r.runTicks < lastLook) === ended ? [i] : [])
    return {n:ids.length, errorM:each(m => mean(ids.map(i => last[m][i])))}
  }
  return {
    actual:outcomes(rows),
    errorM:each(m => e[m].map(mean)),
    coverage:each(m => e[m].map((xs,i) => mean(xs.map(x => Number(x <= models[m].radius[i]))))),
    reductionsM:Object.fromEntries(pairs.map(([a,b]) => [a+'-'+b, paired(last[a], last[b])])),
    endedBeforeLook:group(true), noEarlierReaction:group(false),
  }
}

function rounded(row:Trial) {
  const bin = ([x,y]:Point):Point => [Math.round(x*10)/10, Math.round(y*10)/10]
  const {now, previous, first} = row.seen
  return {...row, seen:{...row.seen, now:bin(now), previous:bin(previous), first:bin(first)}}
}

const stage = process.argv[2]
if (stage === 'pilot') save('pilot', pilot())
else if (stage === 'fit') save('frozen', train())
else if (stage === 'confirm') {
  const raw = read('frozen')
  const digest = hash('sha256', raw)
  assert.equal(digest, process.argv[3], 'Supply the SHA-256 printed by fit')
  const {fingerprint:pin, models} = JSON.parse(raw)
  assert.equal(fingerprint, pin, 'Code or protocol changed after fitting')
  const standard = collect(3230000, 2000), transfer = collect(3240000, 1000, true)
  save('results', {digest, confirmation:evaluate(standard,models), transfer:evaluate(transfer,models),
    coarseTransfer:evaluate(transfer.map(rounded),models)})
} else throw Error('Expected pilot, fit or confirm <digest>')

const used = process.cpuUsage(cpu)
console.log(process.version, process.platform, process.arch, {
  wallSeconds:(performance.now()-start)/1000, cpuSeconds:(used.user+used.system)/1e6,
  peakMiB:process.resourceUsage().maxRSS/1024,
})

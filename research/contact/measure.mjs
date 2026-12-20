// Run separately from the game tests. The physical pass needs no browser.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { recordPossession, startingWorld } from '../../src/possession.ts'
import { play } from '../../src/small-match/index.ts'
import { motor } from '../../src/small-match/movement.ts'
import { makeBrain } from '../../src/small-match/player.ts'
import { support } from '../../src/small-match/team.ts'
import { approach, contest, drill, oblique, receive, withRunners } from './drills.ts'
import { observe } from './observe.ts'

const seed = 42, brain = makeBrain(support)
const digest = r => hash('sha256',JSON.stringify(r)).slice(0,16)
const paired = approach(0,2.4)
const openings = {
  pass:approach(), miss:approach(.25), unreachable:approach(1.5),
  stationary:receive(), turning:receive(0,.8,.1), running:receive(6),
  contest:contest(), defender:paired,
  ...Object.fromEntries([-90,-60,-30,0,30,60,90].map(a => ['angle'+a,oblique(a*Math.PI/180)])),
}
const records = {}
for (const [name,d] of Object.entries(openings)) records[name] = observe(drill(d))
const original = records.pass.replay
for (const name of ['miss','unreachable']) {
  const r = records[name].replay
  assert.deepEqual(r.frames.map(f=>f.intents),original.frames.map(f=>f.intents))
  assert.deepEqual(r.frames.map(f=>f.players),original.frames.map(f=>f.players))
}
const swapped = contest()
swapped.players.reverse()
const reversed = observe(drill(swapped))
const motion = r => r.replay.frames.map(f=>f.ball)
const impulses = r => r.impacts.map(({index,...p})=>p)
assert.deepEqual(motion(reversed),motion(records.contest))
assert.deepEqual(impulses(reversed),impulses(records.contest))

const trial = recordPossession(startingWorld(seed))
records.possession = { frames:trial.map(s=>s.frame), touches:trial.at(-1).touches }
records.match = observe({ options:{seed,motor,brains:[brain,brain]} })
const replay = digest(records.match.replay)
assert.equal(replay,digest(play(seed)),'Probe changed the seeded game')
for (const n of [6,22]) {
  const d = withRunners(paired,n)
  const r = records['players'+n] = observe(drill(d))
  assert.deepEqual(motion(r),motion(records.defender))
  assert.deepEqual(r.impacts,records.defender.impacts)
  assert.equal(new Set(d.players.map(p=>p.id)).size,n)
}

function quantile(values,p) {
  const sorted = values.toSorted((a,b)=>a-b)
  const n = sorted.length
  if (p===.5 && n%2===0) return (sorted[n/2-1]+sorted[n/2])/2
  return sorted[Math.ceil(p*n)-1]
}
const cm = metres => Math.round(metres*10000)/100
function describe(events) {
  const measured = events.filter(e=>e.error)
  return { contacts:events.length, measured:measured.length,
    pointErrorP95cm:cm(quantile(measured.map(e=>e.error.point),.95)),
    largestBallXYcm:cm(Math.max(...events.map(e=>e.ballXY))),
    medianVelocityDifference:quantile(measured.map(e=>e.error.follow),.5),
    differentSupport:measured.filter(e=>e.error.plant).length }
}
const summary = { seed,replay }
for (const kind of ['strike','touch']) summary[kind]=describe(records.match.impacts.filter(i=>i.kind===kind))
console.log(summary)
const observations = Object.fromEntries(Object.entries(records).map(([k,r])=>[k,r.impacts??r.touches]))
const result = { summary, observations }
if (process.argv.includes('--rig')) {
  const reach = result.reach = !process.argv.includes('--gait-only')
  const {withBrowser} = await import('../../tools/body-browser.mjs')
  const meshes = result.meshes = {}
  await withBrowser(async page=>{
    await page.route('**/measure',route=>route.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'}))
    await page.goto('/measure')
    await page.evaluate(async()=>{ window.measure=await (await import('/research/contact/inspect.ts')).inspector() })
    for (const [name,r] of Object.entries(records)) {
      meshes[name] = await page.evaluate(([record,reach])=>window.measure(record,reach),[r,reach])
    }
    result.chromium = page.context().browser().version()
  })
  const rows = {}
  function report(name,events,miss = null) {
    const distances = key=>events.map(e=>e[key])
    const absolute = (key,p) => events.length ? cm(quantile(distances(key).map(Math.abs),p)) : null
    rows[name] = { events:events.length, physicalCm:absolute('physical',.5),
      visibleCm:absolute('visible',.5), visibleP95cm:absolute('visible',.95),
      overlap:events.filter(e=>e.visible<=0).length, within150ms:events.filter(e=>e.lag!==null).length,
      missCm:miss===null ? null : cm(miss) }
  }
  for (const [name,{contacts,closestMiss}] of Object.entries(meshes)) {
    if (name==='match') for (const kind of ['strike','touch']) report(kind,contacts.filter(e=>e.kind===kind))
    else report(name,contacts,closestMiss)
  }
  console.table(rows)
}
await mkdir('artifacts/contact',{recursive:true})
const name = !result.meshes ? 'physical' : result.reach ? 'surface' : 'gait-only'
await writeFile('artifacts/contact/'+name+'.json',JSON.stringify(result,null,2)+'\n')

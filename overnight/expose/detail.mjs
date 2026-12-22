// Retrospective replay of already measured development inputs. Run from the repo root.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'

const lab = f => pathToFileURL(resolve('research/phase1/expose', f + '.mjs')).href
const { play, verifyCut } = await import(lab('watch'))
const { body, intent, physical, moving } = await import(lab('assay'))
const { distance } = await import(lab('starts'))
const output = p => new URL(p, import.meta.url)
const json = p => JSON.parse(readFileSync(output(p)))
const cases = []
function sample(run, tick) {
  const { frames, id } = run, frame = frames[tick]
  const self = body(frame,id), belief = frame.views[id]
  const previous = frames[tick - 1]
  const rivals = frame.players.filter(p => p.team !== self.team)
  const nearest = rivals.sort((a, b) => distance(self, a) - distance(self, b))[0]
  const seen = belief.others.find(p => p.id === nearest.id)
  const d = intent(frame,id)
  return { tick, x: self.x, y: self.y, velocity: [self.vx,self.vy], facing: self.facing,
    boot: frame.boots[frame.players.indexOf(self)], intent: d, felt: belief.justTouched,
    nearest: nearest.id, separation: distance(self,nearest), nearestAge: seen?.age ?? null, sight: seen ?? null,
    previousDistance: previous && distance(body(previous,id),body(previous,nearest.id)),
    rivalsClosingInView: rivals.filter(p => moving(frame,previous,id,p.id)).map(p => p.id),
    ball: frame.ball, worldVelocity: frame.physical.v, privateBall: belief.ball, line: frame.readings[id]?.line,
    offer: frame.readings[id]?.offer, settled: frame.control ?? null }
}

function events(run) {
  let i = 0
  return run.events.map(e => {
    if (!physical(e)) return e
    const hit = run.hits[i++]
    const d = intent(run.frames[e.decisionTick],e.player)
    return { ...e, ...hit, substep: hit.step % 6, chosenAt: d.chosenAt, request: d.action,
      requestedSwing: d.swing, reason: d.reason }
  })
}

function describe(run, cut, from, choice, expected) {
  const all = events(run)
  const pass = all.find(e => e.kind==='strike' && e.action==='pass' && e.player===from && e.chosenAt===choice)
  const after = pass && all.find(e => physical(e) && e.time>pass.time+1e-8)
  const next = all.find(e => e.kind==='strike' && e.time>=cut.tick/20)
  const at = expected.pass ?? expected.launch
  assert.equal(pass?.time,at?.time)
  assert.equal(after?.time,expected.first?.time)
  const onset = run.frames.find(f => {
    const d = intent(f,from)
    return d.chosenAt===choice && d.action==='pass' && d.swing>0
  })?.tick
  const marks = new Set([cut.tick-1,cut.tick,cut.tick+1,choice,onset])
  if (pass) for (const q of [pass,after,expected.response?.action]) {
    if (q) for (let i=-1;i<=1;i++) marks.add(q.decisionTick+i)
  }
  const low = Math.min(cut.tick/20, (pass ?? next).time) - .1
  const high = Math.min(run.frames.at(-1).tick/20,cut.tick / 20 + 5)
  const selected = all.filter(q => q.time>=low && q.time<=high)
  const bump = run.bumps.find(b => b.step>=cut.tick*6 && b.step/120<=high)
  if (bump) marks.add(Math.floor(bump.step/6))
  const action = expected.response?.action
  const following = action && all.find(e => physical(e) && e.time>action.time+1e-8)
  if (following) marks.add(following.decisionTick)
  return { hash: run.hash, choice, onset, pass: pass ?? null, first:after ?? null, next,
    control: expected.response?.control ?? null, action: action ?? null, following: following ?? null,
    firstBump: bump ?? null, snapshots: run.frames.filter(f => marks.has(f.tick)).map(f => sample(run,f.tick)),
    events:selected }
}

function pair(label, config, frozen, reference) {
  const {cut} = frozen
  const fixed = reference ?? play(config)
  const old = play(config,cut)
  assert.equal(old.hash,frozen.old.hash)
  assert.equal(fixed.hash,frozen.fixed.hash)
  const prefix = verifyCut(old,fixed,cut)
  assert.equal(JSON.stringify(prefix),JSON.stringify(frozen.prefix))
  const from = cut.from ?? 'home-8', choice = cut.choice ?? frozen.fixed.choice
  const arms = {old:describe(old,cut,from,choice,frozen.old),fixed:describe(fixed,cut,from,choice,frozen.fixed)}
  if (arms.fixed.pass) assert.deepEqual(arms.fixed.pass,arms.old.pass)
  const clock = key => {
    for (let i=0; i<old.steps.length; ++i) {
      const a=old.steps[i], b=fixed.steps[i]
      if (a.step<=cut.tick*6) continue
      if (!equal(key(a),key(b))) return a.step/120
    }
    return null
  }
  const gap = old.steps.slice(cut.tick*6).map((a,i) => {
    const b = fixed.steps[cut.tick*6+i]
    return {time:a.step/120,metres:distance(a,b),boot:distance(a.boot,b.boot),ball:distance(a.ball,b.ball)}
  })
  const end = arms.fixed.first?.time ?? arms.fixed.next.time
  const before = gap.filter(s => s.time<end)
  const row = { label, config, cut, prefix, firstBody:clock(s=>[s.x,s.y]), firstBoot:clock(s=>s.boot),
    firstBall:clock(s=>[s.ball,s.v,s.spin]), at50ms:gap[5], justBefore:before.at(-1),
    maxBefore:before.reduce((p,s)=>Math.max(p,s.metres),0), ...arms }
  assert(!arms.fixed.first || row.firstBall===null || row.firstBall>=Math.min(arms.fixed.first.time,arms.old.first.time)-1e-8)
  cases.push(row)
  console.log(JSON.stringify([label,cut.tick,row.at50ms.metres,row.firstBall,row.maxBefore,
    ...['old','fixed'].map(k => {
      const a=row[k], s=a.snapshots.find(q=>q.tick===a.first?.decisionTick)
      return [a.onset,a.pass?.time,a.first?.player,a.first?.time,s?.nearest,s?.separation,s?.nearestAge,
        a.firstBump?.step,a.control?.time,a.action?.time,a.following?.player]
    })]))
}
const kickoff = json('recommit.json').find(r=>r.config.seed===9898367)
assert.deepEqual(kickoff.trials.map(r=>r.cut.choice),[207,216])
const scoped = {...kickoff.config,focus:'away-9'}
const ordinary = play(scoped)
assert.equal(ordinary.hash,json('kickoff.json').rows.find(r=>r.config.seed===9898367).hash)
for (const row of kickoff.trials) pair('ordinary-'+row.cut.choice,scoped,row,ordinary)
for (const [file,seed] of [['sprint',9898309],['cross',9898313],['rolling',9898322]]) {
  const row = json(file+'.json').find(r => r.config.seed===seed)
  assert(row.cut)
  pair(file,row.config,row)
}
const data = JSON.stringify(cases)+'\n'
if (process.argv.includes('--check')) assert.equal(data,readFileSync(output('detail.json'),'utf8'))
else writeFileSync(output('detail.json'),data,{flag:'wx'})

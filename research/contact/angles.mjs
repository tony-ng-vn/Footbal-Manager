// Off-axis attempts frozen in stroke.md. The other runner uses the same
// lateral drill as cases.mjs. No access to intentions or expected outcomes.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { approach,drill,oblique,rolling,runner,withRunners } from './drills.ts'
import { comparison } from './comparison.mjs'

const mode = process.argv[2]
const { run,make,strikeUsesTravel } = await comparison(mode)
const lateral = approach(0,2.4)
function attempt({ degrees,speed,delay,offset,side,count }) {
  const angle = side*degrees*Math.PI/180
  const start = oblique(angle)
  const team = side>0 ? 0 : 1
  const p = start.players[0]
  const active = runner(p.x,p.y,angle,speed,team)
  const players = [active]
  const defender = lateral.players[1]
  if (count>1) players.push(runner(defender.x,side*defender.y,Math.PI,0,1-team,4))
  const opening = withRunners({
    players,seconds:start.seconds,ball:rolling(0,side*offset),
    command(p,t) {
      if (p.id===active.id) {
        const q = start.command(p,t)
        const on = t>=delay && t<1.2
        return { ...q,action:on?'pass':'chase',swing:on?7:0 }
      }
      const q = lateral.command(defender,t)
      return { ...q,target:{x:q.target.x,y:side*q.target.y} }
    },
  },count)
  const state = drill(opening)
  state.options.motor = ()=>make(new Map())
  const { hits } = run(state,{keep:()=>false})
  const h = hits[0]
  const v = h?.outgoing.velocity
  return { first:h?.time, action:h?.action, kind:h?.kind ?? 'miss', gap:h?.gap,
    mismatch:h?.mismatch, outgoing:v && Math.hypot(v.x,v.y,v.z),
    departure:v && side*Math.atan2(v.y,v.x)*180/Math.PI, count:hits.length,
    activeStrikes:hits.filter(e=>e.player===active.id && e.kind==='strike').length,
    defenderTouches:hits.filter(e=>e.player===players[1]?.id).length }
}

const records = []
for (const count of [1,22]) {
  for (const degrees of [20,50,85]) for (const speed of [1.2,3.8]) {
    for (const delay of [.25,.55]) for (const offset of [0,.28,1.5]) {
      for (const side of [1,-1]) {
        const setup = { degrees,speed,delay,offset,side,count }
        const outcome = attempt(setup)
        assert(outcome.activeStrikes<=1)
        if (strikeUsesTravel && outcome.kind!=='miss') assert.equal(outcome.mismatch,0)
        records.push({ setup,outcome })
      }
    }
  }
  for (const offset of [0,.28,1.5]) {
    const rows = records.filter(r=>r.setup.offset===offset && r.setup.count===count)
    const groups = Object.groupBy(rows,r=>r.outcome.kind)
    console.log(mode,count,offset,rows.length,Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])))
  }
}
await mkdir('artifacts/contact',{recursive:true})
await writeFile('artifacts/contact/angles-'+mode+'.json',JSON.stringify(records)+'\n')

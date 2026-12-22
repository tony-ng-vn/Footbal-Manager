// Initial experiment with the unchanged Watch selector. Print every passage,
// including those without a subsequent action in the prefix.
import { opening } from '../integration/recording.ts'
import { passages, noContactRuns, inspect, impulse } from '../integration/passage.ts'
import { cases, fixtureAt } from './fixtures.ts'
import { createHash } from 'node:crypto'
const hash = obj => createHash('sha256').update(JSON.stringify(obj)).digest('hex')
const results = []
for (const arg of process.argv.slice(2)) {
  const config = fixtureAt(+arg)
  const replay = opening(config)
  const event = e => e && [replay.events.indexOf(e), e.time, e.player, e.kind, e.action, e.decisionTick]
  const runs = noContactRuns(replay).map(r => ({ ...r, request: replay.requests[r.end][replay.roster.findIndex(p=>p.id===r.player)],
    later: event(replay.events.find(e=>impulse(e) && e.player===r.player && e.decisionTick>r.end)) }))
  const plays = passages(replay).map(p => {
    const { request, eyes, next } = inspect(replay, p.player, p.contact.decisionTick)
    return { player:p.player, passer:p.pass.player, pass:event(p.pass), contact:event(p.contact),
      pressure:p.pressure, was:p.was, gap:p.gap, defender:p.defender, support:p.support, request, age:eyes.ball?.age, next,
      strike:event(p.strike), other:event(p.other), control:event(p.control), lost:event(p.loss?.control) }
  })
  const eyes = replay.frames.flatMap(f=>f.beliefs.map(b=>!b.ball?'missing':f.restart?'restart':b.ball.age?'stale':'fresh'))
  results.push({seed:cases[arg].seed,direction:config.homeDirection,endTick:replay.end,
    events:replay.events.length, digest:hash(replay.events), complete:hash(replay),
    counts:Object.fromEntries([...new Set(eyes)].map(k=>[k,eyes.filter(v=>v===k).length])),plays,runs})
}
console.log(JSON.stringify(results,null,2))

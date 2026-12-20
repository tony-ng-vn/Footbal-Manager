// Offline diagnostic. Fix the entire played prefix before the extra choice.
import assert from 'node:assert/strict'
import { passStart,passOptions } from '../../../../src/pass-scenarios.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { play } from '../arena.ts'
import { commands, cue, menu } from '../adaptation/commands.ts'
import { attempt } from '../adaptation/trial.ts'

function measure(tick:number) {
  const empty = () => ({keep:0,knownAt250:0,knownLater:0,hindsight:0})
  const total = {received:empty(),clean:empty()}
  let available = 0, changed = 0
  for (let seed = 3800000; seed < 3800200; seed++) {
    const start = passStart(seed)
    const rows = trainingRuns.map(run => {
      const played = attempt('update',start,run)
      const history:number[][] = []
      const options = menu.map(c => {
        const end = play(start,passOptions(0,run),commands((s,i) => {
          if (!c && i<=tick) {
            const rival = s.others.find(p=>p.team!==s.self.team)!
            history.push([rival.x,rival.y,rival.vx,rival.vy,rival.facing])
          }
          return i < tick ? played.request[i] : c
        }))
        return {contact:end.touches[0],...outcome(end)}
      })
      const held = played.last % menu.length
      assert.deepEqual(options[held].contact,played.kick)
      assert.equal(options[held].received,played.received)
      available += +(played.request.length > tick)
      const k = played.kick
      changed += +options.some(({contact:v}) => Math.abs(k.time-v.time) +
        Math.abs(k.after-v.after) + Math.hypot(k.foot.x-v.foot.x,k.foot.y-v.foot.y) > 1e-9)
      return {played,options,history}
    })
    for (const key of ['received','clean'] as const) {
      const sum = total[key]
      const best = (n:number) => {
        const groups = Map.groupBy(rows,row=>JSON.stringify(row.history.slice(0,n+1)))
        let hits = 0
        for (const group of groups.values()) {
          hits += Math.max(...menu.map(c=>group.filter(r=>r.options[c][key]).length))
        }
        return hits
      }
      sum.keep += rows.filter(r=>r.played[key]).length
      sum.knownAt250 += best(cue)
      sum.knownLater += best(tick)
      sum.hindsight += rows.filter(r=>r.options.some(o=>o[key])).length
    }
  }
  return {tick,cases:1000,available,changed,...total}
}

console.log(JSON.stringify([measure(6),measure(9)],null,2))

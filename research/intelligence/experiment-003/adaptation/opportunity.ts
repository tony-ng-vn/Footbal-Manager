// Offline only. Equal opening weights, then equal prior runs within each.
import assert from 'node:assert/strict'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { play } from '../arena.ts'
import { commands, menu, steering } from './commands.ts'

export function bounds(score:number[][][], history:string[][], actions:number[]) {
  const rivals = score.map((_,i) => i)
  const total = (a:number,b:number,runs = rivals) => runs.reduce((s,r) => s + score[r][a][b],0)
  const best = (f:(a:number) => number) => Math.max(...actions.map(f))
  const observed = best(a => {
    const groups = Map.groupBy(rivals, r => history[r][a])
    let hits = 0
    for (const group of groups.values()) hits += best(b => total(a,b,group))
    return hits
  })
  return { stock:total(0,0), single:best(a => total(a,a)), pair:best(a => best(b => total(a,b))),
    observed, perfect:rivals.reduce((s,r) => s + best(a => best(b => score[r][a][b])),0) }
}

function probe(cue:number) {
  const sums:Record<string,Record<string,number>> = {}
  let changed = 0, switches = 0
  for (let seed = 3500000; seed < 3500200; seed++) {
    const world = passStart(seed)
    const history:string[][] = []
    const results = trainingRuns.map((run,r) => {
      history[r] = []
      return menu.map(a => {
        const trials = menu.map(b => {
          const seen:number[][] = []
          const end = play(world,passOptions(0,run),commands((s,t) => {
            if (t <= cue) {
              const d = s.others.find(p => p.team !== s.self.team)!
              seen.push([d.x,d.y,d.vx,d.vy,d.facing])
            }
            return t < cue ? a : b
          }))
          const key = JSON.stringify(seen)
          history[r][a] ??= key
          assert.equal(history[r][a],key)
          return { ...outcome(end), contact:JSON.stringify(end.touches[0]) }
        })
        for (const b of menu) if (a !== b) {
          switches++
          changed += +(trials[a].contact !== trials[b].contact)
        }
        return trials
      })
    })
    for (const field of ['received','clean'] as const) {
      const scores = results.map(row => row.map(pair => pair.map(trial => +trial[field])))
      for (const [name,actions] of Object.entries({full:menu,steering,speed:[0,3,4]})) {
        const sum = sums[field + '-' + name] ??= {}
        for (const [k,n] of Object.entries(bounds(scores,history,actions))) sum[k] = (sum[k] ?? 0) + n
      }
    }
  }
  return {cue, openings:200, cases:1000, changed, switches, sums}
}

if (import.meta.main) console.log(JSON.stringify([probe(2),probe(5)],null,2))

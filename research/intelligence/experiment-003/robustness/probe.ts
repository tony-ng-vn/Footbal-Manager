import assert from 'node:assert/strict'
import type { Sample } from '../../../../src/possession.ts'
import { defenseFor, trainingRuns } from '../../../../src/stopping.ts'
import { compare } from '../../stopping/paired.ts'
import { opening, policies, positions, replay, splits, trial, type Policy, type Position, type Row } from './replay.ts'

const pairs = policies.flatMap((a,i) => policies.slice(0,i).map(b => [a,b] as const)).reverse()
const shifts = { defender:['minus','plus'], passer:['near','far'] } as const
const win = (r:Row,p:Position,a:Policy,b:Policy) => r[p][a].received && !r[p][b].received
const changed = (r:Row,p:Position,a:Policy) =>
  r[p][a].opening !== r.original[a].opening || r[p][a].last !== r.original[a].last

export function contrast(rows:Row[], copies:number, p:Position, a:Policy, b:Policy) {
  const paired = (key:'received'|'clean'|'direct') =>
    compare(rows.map(r => r[p][a][key]),rows.map(r => r[p][b][key]),copies)
  const split = (x:Policy,y:Policy) => {
    const count = { touched:0, close:0, direct:0, other:0, defenderNext:0, stopped:0 }
    for (const r of rows) if (win(r,p,x,y)) {
      const o = r[p][x]
      count[!o.clean ? 'touched' : o.direct ? 'direct' : o.gap !== null ? 'close' : 'other']++
      count.defenderNext += +o.defenderNext
      count.stopped += +o.stopped
    }
    return count
  }
  return { received:paired('received'), clean:paired('clean'), direct:paired('direct'),
    gains:split(a,b), losses:split(b,a) }
}

export function survival(rows:Row[], a:Policy, b:Policy, moved:readonly [Position,Position]) {
  const gains = rows.filter(r => win(r,'original',a,b))
  const both = gains.filter(r => moved.every(p => win(r,p,a,b)))
  const reversed = (r:Row,p:Position) => win(r,p,b,a)
  const newPair = (r:Row,p:Position) => changed(r,p,a) || changed(r,p,b)
  return { gains:gains.length, bothWin:both.length,
    bothReceive:gains.filter(r => moved.every(p => r[p][a].received)).length,
    anyLoss:gains.filter(r => moved.some(p => reversed(r,p))).length,
    anyChange:gains.filter(r => moved.some(p => newPair(r,p))).length,
    fixedReversal:gains.filter(r => moved.some(p => reversed(r,p) && !newPair(r,p))).length,
    allClean:both.filter(r => r.original[a].clean && moved.every(p => r[p][a].clean)).length,
    allDirect:both.filter(r => r.original[a].direct && moved.every(p => r[p][a].direct)).length }
}

function examples(rows:Row[]) {
  const closest = rows.filter(r => r.flight).sort((x,y) => x.flight!.centre-y.flight!.centre)[0]
  if (closest) {
    const {seed,run,flight,original:{update}} = closest
    console.log('closest',JSON.stringify({ seed,run,flight,update }))
  }
  for (const [a,b] of pairs) {
    const flips = rows.flatMap(r => win(r,'original',a,b) ? shifts.defender
      .filter(p => win(r,p,b,a)).map(p => ({r,p})) : [])
    if (!flips.length) continue
    const {r,p} = flips.find(({r,p}) => !changed(r,p,a) && !changed(r,p,b)) ?? flips[0]
    console.log('reversal',r.seed,r.run,a,b,p)
    for (const at of ['original',p] as const) for (const policy of [a,b]) {
      const trace:Sample[] = []
      const o = replay(opening(r.seed,at),r.run,policy,trace)
      assert.deepEqual(o,r[at][policy])
      const touches = trace.at(-1)!.touches.map(t => [t.player,t.action,t.time,t.before,t.after])
      console.log(at,policy,o.opening,o.last,o.control ?? 'loose',o.tick,JSON.stringify(touches))
    }
    break
  }
}

function report(label:string, rows:Row[], copies:number) {
  console.log(label,'openings',rows.length/copies,'plays per position and policy',rows.length)
  const checks = rows.flatMap(r => r.checks)
  console.log('mirror comparisons pair sequence numeric finish score')
  console.log('mirror',checks.length,...(['pair','sequence','numeric','finish','score'] as const)
    .map(k => checks.filter(c => c[k]).length))
  console.log('position policy received clean direct defender loose retained defenderNext stopped noPass looks revised changedPair')
  for (const p of positions) for (const a of policies) {
    const plays = rows.map(r => r[p][a])
    const totals = (['received','clean','direct','intercepted','loose','retained','defenderNext','stopped'] as const)
      .map(key => plays.filter(o => o[key]).length)
    console.log(p,a,...totals,plays.filter(o => o.kickTime === null).length,plays.filter(o => o.looks).length,
      plays.filter(o => o.opening !== o.last).length,rows.filter(r => changed(r,p,a)).length)
  }
  console.log('position policy base [wins losses delta low high] x (received clean direct)',
    '[touched close direct other defenderNext stopped] x (gains losses)')
  const values = (c:ReturnType<typeof compare>) => [c.wins,c.losses,c.delta,...(c.ci95 ?? ['NA','NA'])]
  for (const p of positions) for (const [a,b] of pairs) {
    const c = contrast(rows,copies,p,a,b)
    console.log(p,a,b,...values(c.received),...values(c.clean),...values(c.direct),
      ...Object.values(c.gains),...Object.values(c.losses))
  }
  console.log('shift policy base gains bothWin bothReceive anyLoss anyChange fixedReversal allClean allDirect')
  for (const [axis,moved] of Object.entries(shifts)) for (const [a,b] of pairs) {
    console.log(axis,a,b,...Object.values(survival(rows,a,b,moved)))
  }
  examples(rows)
}

if (import.meta.main) {
  const name = process.argv[2] as keyof typeof splits
  assert.ok(Object.hasOwn(splits,name),'Choose pilot or fresh')
  const [first,n] = splits[name], start = performance.now()
  const groups = Array.from({length:n},(_,i) => trainingRuns.map(run => trial(first+i,run)))
  for (const g of groups) for (const p of positions) {
    assert.ok(g.every(r => r[p].plan.opening === g[0][p].plan.opening),'Hidden run changed the opening plan')
  }
  const main = groups.map(g => g.find(r => r.run === defenseFor(r.seed))!)
  console.log(name,first,first+n-1)
  report('main',main,1)
  report('crossed',groups.flat(),trainingRuns.length)
  console.error(process.version,((performance.now()-start)/1000).toFixed(2),'s',process.resourceUsage().maxRSS,'KiB peak')
}

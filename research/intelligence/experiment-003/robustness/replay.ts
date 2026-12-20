import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { OFFSET, type Sample, type World } from '../../../../src/possession.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { commands, cue, menu } from '../adaptation/commands.ts'
import { reader, type Checkpoint } from '../adaptation/policy.ts'
import { play } from '../arena.ts'
import { inspect } from '../audit/audit.ts'

const raw = readFileSync(new URL('../adaptation/checkpoint.json',import.meta.url))
assert.equal(hash('sha256',raw),'0bb2db56ef1ad703f98811e030a57b6c171f4d2b2532d986ff497406aa7c1b48')
export const checkpoint:Checkpoint = JSON.parse(raw.toString())
export const splits = { pilot:[3600000,100], fresh:[3610000,1000] } as const
export const positions = ['original','minus','plus','near','far'] as const
export const policies = ['immediate','constant','plan','update'] as const
export type Position = typeof positions[number]
export type Policy = typeof policies[number]

export function opening(seed:number, position:Position|'mirror') {
  assert.ok(Number.isInteger(seed) && Object.values(splits).some(([s,n]) => seed >= s && seed < s+n))
  const w = passStart(seed,position === 'mirror')
  if (position === 'original' || position === 'mirror') return w
  const [passer, receiver, defender] = w.players
  const dx = receiver.x - w.ball.position.x, dy = receiver.y - w.ball.position.y
  const len = Math.hypot(dx,dy)
  if (position === 'minus' || position === 'plus') {
    const d = (position === 'plus' ? .10 : -.10) / len
    defender.x -= d*dy
    defender.y += d*dx
  } else {
    const d = (position === 'near' ? .05 : -.05) / len
    passer.x += d*dx
    passer.y += d*dy
  }
  return w
}

export function replay(w:World, run:number, policy:Policy, trace:Sample[] = []) {
  const fixed = policy === 'constant' ? checkpoint.constant : 0
  const live = policy === 'plan' || policy === 'update'
    ? reader(checkpoint.received,checkpoint.evidence,policy) : undefined
  const adjust = commands(live?.read ?? ((_,tick) => tick < cue ? Math.floor(fixed/menu.length) : fixed%menu.length))
  const end = play(w,passOptions(0,run),adjust,trace)
  const o = inspect(trace)
  const defenderNext = o.received && end.touches[1]?.player === 'away-3'
  const stopped = defenderNext && end.touches.find(t => t.player === 'home-7')?.before === 0
  return { ...o, direct:o.gap !== null && o.gap >= .32, defenderNext, stopped, opening:live?.state.opening ?? fixed,
    last:live?.state.last ?? fixed, looks:live?.state.looks ?? 0, control:end.control, tick:end.frame.tick }
}

type Result = ReturnType<typeof replay>
const samePair = (a:Result,b:Result) => a.opening === b.opening && a.last === b.last
function checkMirror(a:Result, b:Result, x:Sample, y:Sample) {
  const sequence = x.touches.length !== y.touches.length || x.touches.some((t,i) =>
    t.player !== y.touches[i].player || t.action !== y.touches[i].action)
  const numeric = !sequence && x.touches.some((t,i) => {
    const u = y.touches[i]
    return [t.time-u.time,t.before-u.before,t.after-u.after,t.position.x-u.position.x,
      t.position.y+u.position.y,t.foot.x-u.foot.x,t.foot.y+u.foot.y].some(d => Math.abs(d) > 1e-9)
  })
  return { pair:!samePair(a,b) || a.looks !== b.looks, sequence, numeric,
    finish:a.control !== b.control || a.tick !== b.tick,
    score:a.received !== b.received || a.clean !== b.clean || a.direct !== b.direct ||
      a.defenderNext !== b.defenderNext || a.stopped !== b.stopped }
}

// Use an actual 20 Hz frame between the two logged contacts for the witness.
// The audit's interpolated minimum need not coincide with any sampled frame.
function closest(trace:Sample[]) {
  const [kick,next] = trace.at(-1)!.touches
  let best = { tick:-1, centre:Infinity, boot:Infinity, height:Infinity }
  for (const {frame:{tick,players,ball}} of trace) {
    if (tick/TICK_HZ <= kick.time || tick/TICK_HZ >= next.time) continue
    const d = players.find(p => p.id === 'away-3')!
    const x = ball.x-d.x, y = ball.y-d.y, centre = Math.hypot(x,y)
    if (centre < best.centre) best = { tick, centre, height:ball.z,
      boot:Math.hypot(x-OFFSET*Math.cos(d.facing),y-OFFSET*Math.sin(d.facing)) }
  }
  return best.tick < 0 ? undefined : best
}

function mapKeys<K extends string,V>(keys:readonly K[], f:(key:K) => V) {
  return Object.fromEntries(keys.map(k => [k,f(k)])) as Record<K,V>
}

export function trial(seed:number, run:number) {
  const mirror = opening(seed,'mirror')
  const checks:ReturnType<typeof checkMirror>[] = []
  let flight:ReturnType<typeof closest>
  const panels = mapKeys(positions,position => {
    const w = opening(seed,position)
    if (position === 'original') assert.deepEqual(reflect(passInput(w)),reflect(passInput(mirror)))
    const panel = mapKeys(policies,policy => {
      const trace:Sample[] = []
      const result = replay(w,run,policy,trace)
      if (position === 'original') {
        const other:Sample[] = []
        const reflected = replay(mirror,run,policy,other)
        checks.push(checkMirror(result,reflected,trace.at(-1)!,other.at(-1)!))
        if (policy === 'update' && result.gap !== null) flight = closest(trace)
      }
      return result
    })
    const {plan,update} = panel
    assert.equal(plan.opening,plan.last)
    assert.equal(plan.opening,update.opening)
    assert.equal(Math.floor(plan.opening/menu.length),Math.floor(update.last/menu.length))
    return panel
  })
  return { seed, run, ...panels, checks, flight }
}

export type Row = ReturnType<typeof trial>

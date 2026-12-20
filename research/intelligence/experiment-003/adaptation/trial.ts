// Offline comparison. A reader is freshly instantiated for every attempt.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { passOptions } from '../../../../src/pass-scenarios.ts'
import type { World, Sample } from '../../../../src/possession.ts'
import { play } from '../arena.ts'
import { inspect } from '../audit/audit.ts'
import { forecastOptions } from '../reference.ts'
import { commands, cue, menu } from './commands.ts'
import { reader, type Checkpoint } from './policy.ts'

const bytes = readFileSync(new URL('checkpoint.json',import.meta.url))
assert.equal(hash('sha256',bytes),'0bb2db56ef1ad703f98811e030a57b6c171f4d2b2532d986ff497406aa7c1b48')
const fit:Checkpoint = JSON.parse(bytes.toString())
export const arms = ['now','forecast','constant','single','plan','update','continuous','cleanPlan','cleanUpdate'] as const
export type Arm = typeof arms[number]

export function attempt(arm:Arm, world:World, run:number, lagTicks=2, trace:Sample[] = []) {
  const request:number[] = []
  const clean = arm === 'cleanPlan' || arm === 'cleanUpdate'
  const move = arm === 'now' || arm === 'forecast' || arm === 'constant' ? null :
    reader(clean ? fit.clean : fit.received,fit.evidence,
      arm === 'cleanPlan' ? 'plan' : arm === 'cleanUpdate' ? 'update' : arm)
  const options = arm === 'forecast' ? forecastOptions(run).options : passOptions(0,run)
  const constant = (t:number) => t < cue ? Math.floor(fit.constant/menu.length) : fit.constant % menu.length
  const adjust = move || arm === 'constant' ? commands((s,t) => {
    const index = move ? move.read(s,t) : constant(t)
    request.push(index)
    return index
  },lagTicks) : undefined
  const end = play(world,options,adjust,trace)
  const result = inspect(trace)
  return { ...result, direct:result.gap !== null && result.gap >= .32, kick:end.touches[0],
    deflected:end.touches.some(t => t.player === 'away-3'), request,
    ...(move?.state ?? {opening:-1,last:-1,looks:0,changes:0}) }
}
export type Result = ReturnType<typeof attempt>

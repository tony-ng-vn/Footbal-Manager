// Research process only. The shared solver file and replay remain unchanged.
// Load a single reviewed variant and discard the hook before running a step.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { recorder } from './recorder.mjs'
import { motor } from '../../src/small-match/movement.ts'
import { limits,stroke } from './stroke.mjs'

export function motorFor(mode) {
  assert(['original','travel','stroke','arrival','reach','damped','follow'].includes(mode))
  if (mode==='original' || mode==='travel') return legs => motor(legs)
  // The flat midline estimate in support.md, rounded down. Keep the
  // earlier trigger unchanged so only the available braking run changes.
  if (mode==='follow') return (legs,states) => stroke(legs,'damped',states,limits.end)
  return (legs,states) => stroke(legs,mode,states)
}

export async function comparison(mode) {
  if (mode==='turn-step') {
    const make = await (await import('./turning.mjs')).turning('step')
    return { run:await recorder(),make,strikeUsesTravel:false }
  }
  if (mode==='supports' || mode==='touching') {
    const { withBound } = await import('./rebound.mjs')
    return { run:await withBound(recorder,mode==='touching'),make:motorFor('original'),strikeUsesTravel:false }
  }
  if (mode==='recoil') {
    const { withRecoil } = await import('./recoil.mjs')
    return { run:await withRecoil(recorder),make:motorFor('original'),strikeUsesTravel:false }
  }
  const make = mode.startsWith('run-') ? await runUp(mode) : motorFor(mode)
  const strikeUsesTravel = mode!=='original'
  const run = strikeUsesTravel ? await withTravel(recorder) : await recorder()
  return { run,make,strikeUsesTravel }
}

// Only the full-size branch exposes the motor's stopping and preparation
// constants. Keep the original trials usable without the period engine.
export async function runUp(mode) {
  const { approach } = await import('./runup.mjs')
  // Hold preparation, stroke and contact law fixed when testing the turn.
  const turn = mode==='run-body'||mode==='run-step'
  const body = turn ? await (await import('./turning.mjs')).turning(mode==='run-step'?'step':'tick') : motor
  const trial = approach(turn ? 'run-rearm' : mode)
  return (legs,states)=>stroke(legs,'damped',states,limits.end,trial,body)
}

// Reuse the exact same velocity substitution in the uninstrumented timer.
export async function withTravel(loadEngine) {
  const solver = import.meta.resolve('../../src/small-match/rules/contact.ts')
  let changed = false
  const hook = registerHooks({
    load(url,context,next) {
      const result = next(url,context)
      if (url!==solver) return result
      const text = result.source.toString()
      const original = 'const foot = strike ? { x: swing * fx, y: swing * fy, z: 0 } : { x: dx / DT, y: dy / DT, z: 0 }'
      assert.equal(text.split(original).length,2,'Review the foot velocity assignment')
      const source = text.replace(original,'const foot = { x: dx / DT, y: dy / DT, z: 0 }')
      changed = true
      return { ...result,source }
    },
  })
  try {
    const engine = await loadEngine()
    assert(changed,'Load the travel comparison before the shared solver')
    return engine
  } finally {
    hook.deregister()
  }
}

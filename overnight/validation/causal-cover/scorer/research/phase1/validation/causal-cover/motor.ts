import assert from 'node:assert/strict'
import type { Legs } from '../../../../src/small-match/movement.ts'
import type { Boot, Intent, MatchFrame, Runner } from '../../../../src/small-match/model.ts'
import { motor, stand, type Tape } from './game.ts'

// Boots can yield to the ball after the motor step. Only compare the gait
// fields here. Full contact and ankle dynamics belong to the free branch.
function parity(players: Runner[], boots: Boot[], next: MatchFrame) {
  for (const [i, p] of players.entries()) {
    const q = next.players[i], a = boots[i], b = next.boots[i]
    assert(p.id === q.id && p.x === q.x && p.y === q.y &&
      p.vx === q.vx && p.vy === q.vy && p.facing === q.facing &&
      a.phase === b.phase && a.plant === b.plant && a.swing === b.swing,
    'Motor state was not reconstructed at ' + next.tick + ' for ' + p.id)
  }
}

export function checkpoints(tape: Tape, ticks: Set<number>) {
  const { frames, fixture } = tape
  const legs: Legs = new Map(), move = motor(legs), states = new Map<number, Legs>()
  const players = tape.inputs[0].map(s => ({ ...s.self }))
  for (const frame of frames) {
    if (ticks.has(frame.tick)) states.set(frame.tick, structuredClone(legs))
    if (frame.tick === frames.length - 1) break
    if (frame.tick === 0) assert.equal(legs.size, 0)
    let boots: Boot[] = []
    for (let k = 0; k < 6; k++) boots = move(players, frame.intents, fixture.pitch)
    parity(players, boots, frames[frame.tick + 1])
  }
  assert.equal(states.size, ticks.size)
  return states
}

type Command = (tick: number, p: Runner, current: Intent) => Intent
export function controls(prior: Intent, masked: Intent[], until: number) {
  return {
    held: () => prior,
    stopped: (_t: number, p: Runner) => stand(p),
    omitted: (t: number, _p: Runner, current: Intent) => t <= until ? masked[t] : current
  }
}

export type Step = { tick: number, actual: Runner, arms: Record<string, Runner>, affected: Record<string, number> }

// Recreate the reference neighbours at 120 Hz. At each physical step,
// only the focal branch retains its own position, velocity and gait.
// These are response probes, not simulated alternative ball contacts.
export function downstream(tape: Tape, index: number, start: number, end: number, snapshot: Legs,
  commands: Record<string, Command>): Step[] {
  const { frames, fixture } = tape
  const world = tape.inputs[start].map(s => ({ ...s.self })), id = world[index].id
  const legs = structuredClone(snapshot), move = motor(legs)
  assert(legs.has(id), 'Need the complete gait state before intervention')
  const controls = Object.entries(commands).map(([name, command]) => {
    const state = structuredClone(snapshot)
    return { name, command, state, advance: motor(state), p: { ...world[index] } }
  })
  // An interaction can move even a runner asked to stand. Replay the same
  // requests alone, and date the first discrepancy in absolute 120 Hz steps.
  const affected: Record<string, number> = {}
  function witness(name: string, p: Runner) {
    const alone = motor(structuredClone(snapshot)), q = { ...p }
    return (request: Intent, step: number) => {
      if (affected[name] !== undefined) return
      alone([q], [request], fixture.pitch)
      if (p.x !== q.x || p.y !== q.y || p.vx !== q.vx || p.vy !== q.vy ||
        p.facing !== q.facing) affected[name] = step
    }
  }
  const real = witness('actual', world[index])
  const isolated = controls.map(a => witness(a.name, a.p))
  const samples: Step[] = []
  for (let tick = start; tick <= end; tick++) {
    samples.push({ tick, actual: { ...world[index] }, affected: { ...affected },
      arms: Object.fromEntries(controls.map(a => [a.name, { ...a.p }])) })
    if (tick === end) break
    const requests = frames[tick].intents
    const variants = controls.map(a => {
      const input = requests.slice(), current = input[index], next = a.command(tick, a.p, current)
      // Preserve any strike request. Only target and facing are experimental.
      input[index] = { ...current, target: next.target, facing: next.facing }
      return input
    })
    let boots: Boot[] = []
    for (let k = 0; k < 6; k++) {
      for (const [n, a] of controls.entries()) {
        const roster = world.map((p, i) => {
          if (i === index) return a.p
          a.state.set(p.id, { ...legs.get(p.id)! })
          return { ...p }
        })
        a.advance(roster, variants[n], fixture.pitch)
        isolated[n](variants[n][index], tick * 6 + k + 1)
      }
      boots = move(world, requests, fixture.pitch)
      real(requests[index], tick * 6 + k + 1)
    }
    parity(world, boots, frames[tick + 1])
  }
  return samples
}

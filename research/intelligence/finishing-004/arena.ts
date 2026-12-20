// Batch adapter for the existing motor, sensor, boot sweep and goal line.
// Node 24, one worker. Each row is an independent episode with no kickoff rules.
import { createInterface } from 'node:readline'
import { DT, RADIUS, type Ball } from '../../../src/physics/types.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { OFFSET } from '../../../src/possession.ts'
import { sin, cos, atan2 } from '../../../src/small-match/angles.ts'
import { field, type Boot, type Intent, type Runner } from '../../../src/small-match/model.ts'
import { motor } from '../../../src/small-match/movement.ts'
import { makeSensor } from '../../../src/small-match/perception/sight.ts'
import { makeBrain } from '../../../src/small-match/player.ts'
import { support } from '../../../src/small-match/team.ts'
import { stepBall } from '../../../src/small-match/rules/contact.ts'
import { command, features, period, predict, type Actor, type Command } from './policy.ts'

const substeps = Math.round(1 / (TICK_HZ * DT))
type Mode = 'training' | 'net' | 'rule' | 'straight' | 'once'
type Start = [number, number, number, number, number, number, number, number?, number?]
type Options = { interval?: number, detail?: boolean, stopAtChallenge?: boolean }

export function trial([distance, y, gap, offset, facing, vx, vy, dx, dy]: Start, mode: Mode, actor?: Actor,
  seconds = 2.4, { interval = period, detail, stopAtChallenge }: Options = {}) {
  const horizon = seconds * TICK_HZ
  if (interval <= 0 || !Number.isSafeInteger(interval) || horizon <= 0 ||
    !Number.isSafeInteger(horizon / interval)) throw Error('Expected whole decision periods')
  const x = field.length / 2 - distance
  const p: Runner = { id: 'home-8', number: 8, team: 0, keeper: false, x: x - gap,
    y: y - offset, vx: 0, vy: 0, facing }
  let ball: Ball = { position: { x, y, z: 0 }, velocity: { x: vx, y: vy, z: 0 },
    spin: { x: -vy / RADIUS, y: vx / RADIUS, z: 0 } }
  const players = [p]
  if (dx !== undefined && dy !== undefined) {
    players.push({ id: 'away-8', number: 8, team: 1, keeper: false, x: x + dx, y: y + dy,
      vx: 0, vy: 0, facing: atan2(-dy, -dx) })
  }
  const defend = players.length > 1 ? makeBrain(support)() : undefined
  let boots: Boot[] = players.map(r => ({ x: r.x + OFFSET * cos(r.facing), y: r.y + OFFSET * sin(r.facing),
    swing: 0, plant: -1, phase: 0 }))
  const move = motor(), spent = new Set<number>()
  const rule = mode === 'rule' ? makeBrain(support)() : undefined
  const sense = makeSensor()
  let last = -Infinity, lastIndex = -1, tick = 0, done = false, goal = false
  let firstIndex = -1, firstTime = -1, struck = false, challenged = false, shotBeforeChallenge = false
  let first: Intent | undefined
  function sight(index = 0) {
    return { tick, self: { ...players[index] }, others: defend ? [{ ...players[1-index] }] : [],
      justTouched: index === lastIndex && tick / TICK_HZ - last < .35,
      recovering: spent.has(index), bootSwing: boots[index].swing, ball: { x: ball.position.x, y: ball.position.y,
        vx: ball.velocity.x, vy: ball.velocity.y } }
  }
  let seen = sense(sight())
  // First defender contact closes the direct finishing chance. Keep playing
  // for the separate all-goals measurement unless only direct reward is needed.
  const status = () => [Number(done), Number(goal && !challenged), Number(firstIndex === 0), Number(struck)]
  function step(action?: Command) {
    if (done) return
    let intent: Intent
    if (rule) intent = rule(sight())
    else if (mode === 'once' && first) intent = first
    else {
      const raw = mode === 'straight' ? [1.25, 0, 0, 2] : action ?? predict(actor!, features(seen, actor?.forecast))
      intent = command(seen, raw)
      first ??= intent
    }
    for (let i = 0; i < interval; i++) {
      if (rule && i) intent = rule(sight())
      const intents = defend ? [intent, defend(sight(1))] : [intent]
      for (let k = 0; k < substeps; k++) {
        const start = boots
        boots = move(players, intents)
        const r = stepBall(ball, players, intents, { start, end: boots, spent }, players[lastIndex]?.team ?? 0)
        ball = r.ball
        for (const c of r.contacts) {
          last = (tick + (k + c.fraction) / substeps) / TICK_HZ
          lastIndex = c.index
          if (firstIndex === -1) { firstIndex = c.index; firstTime = last }
          if (c.index === 1) challenged = true
          else if (c.kind === 'strike') {
            struck = true
            if (!challenged) shotBeforeChallenge = true
          }
        }
        if (r.exit || (stopAtChallenge && challenged)) {
          goal = r.exit?.kind === 'goal' && r.exit.team === 0 && Number.isFinite(last)
          done = true
          return
        }
      }
      tick++
      seen = sense(sight())
    }
    done = tick >= horizon
  }
  return {
    state: () => [features(seen), ...status()],
    advance(a: Command) { step(a); return this.state() },
    play() {
      while (!done) step()
      const flags = status().slice(1)
      return detail ? [...flags, Number(firstIndex === 1), Number(shotBeforeChallenge),
        Number(challenged), Number(goal), firstTime] : flags
    }
  }
}

type Request = { starts: Start[], mode: Mode, actor?: Actor, seconds?: number, options?: Options } | { actions: Command[] }
if (import.meta.main) {
  let batch: ReturnType<typeof trial>[] = []
  for await (const line of createInterface({ input: process.stdin })) {
    const q: Request = JSON.parse(line)
    if ('starts' in q) {
      batch = q.starts.map(row => trial(row, q.mode, q.actor, q.seconds, q.options))
      console.log(JSON.stringify(batch.map(g => q.mode === 'training' ? g.state() : g.play())))
    } else {
      if (q.actions.length !== batch.length) throw Error('Mismatched batch')
      console.log(JSON.stringify(batch.map((g, i) => g.advance(q.actions[i]))))
    }
  }
}

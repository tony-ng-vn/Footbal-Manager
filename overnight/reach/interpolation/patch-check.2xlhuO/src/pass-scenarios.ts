import { startingWorld, type World } from './possession.ts'
import { rng } from './random.ts'

export function passOptions(waitTicks: number, runTicks = 12) {
  return { passerId: 'home-8', waitTicks, runnerId: 'away-3', runTicks }
}

// Sample an ongoing run near the lane. Never simulate or filter by outcome here.
// Mirror the entire world across the x axis without drawing any new randomness.
export function passStart(seed: number, mirror = false, challenge = false): World {
  const random = rng(seed)
  const range = (lo: number, hi: number) => lo + (hi - lo) * random()
  const sign = () => random() < .5 ? -1 : 1
  const world = startingWorld(seed)
  const [passer, receiver, defender] = world.players
  const ball = world.ball.position
  const flip = mirror ? -1 : 1
  const heading = sign() * (challenge ? range(.45, .7) : range(0, .45))
  const cos = Math.cos(heading), sin = Math.sin(heading)
  const length = challenge ? range(16, 18) : range(10, 16)
  ball.x = range(-2, 2) - cos * length / 2
  ball.y = flip * (range(-2, 2) - sin * length / 2)

  // All distances and velocities below are relative to the ball-to-receiver line.
  function place(player: typeof passer, along: number, across: number, facing: number) {
    player.x = ball.x + cos * along - sin * across
    player.y = ball.y + flip * (sin * along + cos * across)
    player.facing = flip * (heading + facing)
  }
  place(passer, -range(.7, 1.3), 0, 0)
  place(receiver, length, 0, Math.PI)
  const side = sign()
  const forward = range(-1.1, 1.1)
  const lateral = side * (random() < .85 ? -1 : 1) * range(2.5, 4.5)
  const along = range(2, 5), across = side * range(1.5, 3.5)
  place(defender, along, across, Math.atan2(-across, -along))
  defender.vx = cos * forward - sin * lateral
  defender.vy = flip * (sin * forward + cos * lateral)
  return world
}

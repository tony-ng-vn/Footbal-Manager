import { copyBall, DT } from '../physics/types.ts'
import { initialWorld, placeBall, sampleBoots, step, type Athlete, type Boot, type Input, type Point, type World } from './controller.ts'
import type { Movements } from './movement.ts'

const capacity = 1 + Math.round(10/DT)

function copyBoot(boot: Boot): Boot {
  const copy = { ...boot, ankle:{...boot.ankle}, heel:{...boot.heel}, toe:{...boot.toe} }
  if (boot.plant) copy.plant = { ...boot.plant }
  if (boot.release) copy.release = { ...boot.release }
  return copy
}

function copyWorld(world: World): World {
  const { player, touch } = world
  const [left,right] = player.boots
  const copy: World = {
    ...world,
    player:{ ...player, weights:{...player.weights}, boots:[copyBoot(left),copyBoot(right)] },
    ball:copyBall(world.ball), orientation:[...world.orientation],
  }
  if (touch) copy.touch = { ...touch, position:{...touch.position} }
  return copy
}

// The controller builds a tree, but callers can edit the live world or place
// a point with extra fields. Check once on save for aliases, missed objects
// and symbol keys (spread copies them, structuredClone skips them).
function detached<T extends object>(source: T, copy: T, seen: object[] = []): boolean {
  if (source===copy || seen.includes(source) || Object.getOwnPropertySymbols(copy).length) return false
  seen.push(source)
  for (const key in source) {
    const value = source[key]
    if (!Object.hasOwn(copy,key) || typeof value==='function' || typeof value==='symbol') return false
    if (value && typeof value==='object' && !detached(value,copy[key] as object,seen)) return false
  }
  return true
}

// Store one snapshot per fixed tick. Seeking costs the same at either end.
// Scrubbing and resuming plays back the recorded future until a new input.
export class Session {
  private history: World[] = []
  readonly #extended = new WeakSet<World>()
  readonly motion: Movements
  world: World
  first = 0
  last = 0

  constructor(motion: Movements) {
    this.motion = motion
    this.world = initialWorld(motion)
    this.save()
  }

  private save() {
    const { tick } = this.world
    let frame = copyWorld(this.world)
    if (!detached(this.world,frame)) {
      frame = structuredClone(this.world)
      this.#extended.add(frame)
    }
    this.history[tick%capacity] = frame
    this.last = tick
    this.first = Math.max(this.first,tick-capacity+1)
  }

  seek(tick: number) {
    const index = Math.min(this.last,Math.max(this.first,Math.round(tick)))
    const frame = this.history[index%capacity]
    this.world = !frame || this.#extended.has(frame) ? structuredClone(frame) : copyWorld(frame)
  }

  branch() {
    this.last = this.world.tick
  }

  place(point?: Point) {
    const ball = this.world.ball = placeBall(this.world.player)
    if (point) Object.assign(ball.position,point)
    this.world.orientation = [0,0,0,1]
    delete this.world.touch
    this.save()
  }

  advance(input: Input) {
    if (this.world.tick < this.last) this.seek(this.world.tick+1)
    else {
      step(this.world,input,this.motion)
      this.save()
    }
  }
}

// Draw a group at different stride phases to measure pose and skinning costs
// without adding scripted football decisions, ball contacts or extra physics.
export function formation(m: Movements, player: Athlete, count: number) {
  const group: Athlete[] = []
  for (let i=1;i<count;i++) {
    const n = Math.ceil(i/2)
    const sign = i%2 ? 1 : -1
    const column = count===6 ? n%3-1 : n%5-2
    const row = count===6 ? 1 : Math.floor(n/5)+1
    const p = {
      ...player,
      x:player.x + column*2.25 + (row%2 ? 1 : 0),
      y:player.y + sign*row*2,
      phase:(player.phase+i*.38197)%1,
      idle:(player.idle+.237*i)%m.tracks.Idle.duration,
    }
    p.boots = sampleBoots(m,p,false)
    group.push(p)
  }
  return group
}

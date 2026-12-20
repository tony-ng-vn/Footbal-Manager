import { Playback } from '../playback.ts'
import { TICK_HZ, type Frame } from '../types.ts'
import { field, type Boot, type Replay } from '../small-match/model.ts'

const match = { id: '3v3', name: '3v3', description: 'Small match', viewWidth: field.length }
export type Pose = Frame & { boots: Boot[] }

export function timeline<T extends Replay>(replay: T) {
  const { frames, events, seed } = replay
  if (!frames.length) throw new Error('This replay has no frames.')
  const end = frames.length - 1
  // Sample just the moving parts. Decisions, score and control stay on whole ticks.
  const clock = new Playback(match, seed, (_, tick) => {
    const { players, ball } = frames[tick]
    return { tick, players, ball }
  })
  clock.restart(match, seed, end)

  // A contact can fall between snapshots. Show its first resulting frame.
  const ticks = events.map(e => Math.min(end, Math.ceil(e.time * TICK_HZ - 1e-9)))
  const cuts = new Set(ticks.filter((_, i) => events[i].kind === 'restart'))
  let picked = -1

  function seek(tick: number) {
    picked = -1
    clock.restart(match, seed, end)
    clock.step(Math.max(0, tick))
  }

  function jump(index: number) {
    if (!events[index]) return
    seek(ticks[index])
    picked = index
  }

  function eventIndex() {
    if (clock.paused && ticks[picked] === clock.tick) return picked
    return ticks.findLastIndex(tick => tick <= clock.tick)
  }

  function pose(): Pose {
    const i = clock.tick
    const a = frames[i], b = frames[i + 1]
    if (!b) return a
    const frame = clock.interpolated()
    const t = frame.tick - i
    if (!t) return a
    // Placement is discontinuous, but the runners keep moving through the whistle.
    if (cuts.has(i + 1) || (b.restart && a.restart?.kind !== b.restart.kind)) frame.ball = { ...a.ball }
    const boots = a.boots.map((boot, j) => {
      const k = b.players.findIndex(p => p.id === a.players[j].id)
      const next = b.boots[k] ?? boot
      const turn = next.phase - boot.phase
      return {
        ...boot, x: boot.x + (next.x - boot.x) * t, y: boot.y + (next.y - boot.y) * t,
        phase: boot.phase + Math.atan2(Math.sin(turn), Math.cos(turn)) * t,
      }
    })
    return { ...frame, boots }
  }

  return { replay, end, clock, ticks, seek, jump, eventIndex, pose }
}

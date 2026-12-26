import { Playback } from '../playback.ts'
import { TICK_HZ, type Frame } from '../types.ts'
import { field, type Boot, type MatchEvent, type Point, type Replay, type Restart } from '../small-match/model.ts'

const match = { id: '3v3', name: '3v3', description: 'Small match', viewWidth: field.length }
export type Pose = Frame & { boots: Boot[] }
export type Clip = { start: number, end: number }
type Reel = { clips: Clip[], index: number, tick: number, picked: number, resume: boolean }
type BallPoint = { time: number, position: Point & { z?: number } }

// Match motion records have scalar fields. Keep extended records detached too.
function hasNested<T extends object>(record: T) {
  for (const key in record) {
    if (typeof record[key] === 'object') return true
  }
  return false
}

function copyMotion(frame: Frame): Frame {
  const { tick, players, ball } = frame
  if (hasNested(ball) || players.some(hasNested)) return structuredClone(frame)
  return { tick, players: players.map(p => ({ ...p })), ball: { ...ball } }
}

// Use recorded outcomes. A shot, deflection and goal can belong to one play.
function moments(events: MatchEvent[], ticks: number[], end: number) {
  const attempts: number[] = [], turnovers: number[] = []
  let control: MatchEvent['team'] | undefined
  for (const [i, e] of events.entries()) {
    if (e.kind === 'goal' || (e.kind === 'strike' && e.action === 'shoot')) attempts.push(i)
    if (e.kind === 'restart') control = undefined
    if (e.kind === 'control') {
      if (control !== undefined && control !== e.team) turnovers.push(i)
      control = e.team
    }
  }

  const clips: (Clip & { event: number })[] = []
  for (const event of attempts.length ? attempts : turnovers) {
    const tick = ticks[event], goal = events[event].kind === 'goal'
    const last = clips.at(-1)
    const start = Math.max(0, tick - 3 * TICK_HZ)
    let stop = tick + Math.round(1.6 * TICK_HZ)
    if (events[event].kind === 'strike') {
      // Keep the flight. A whistle or a recovery can end it early.
      stop = tick + 3 * TICK_HZ
      for (let i = event + 1; i < ticks.length && ticks[i] < stop; i++) {
        if (['goal', 'out', 'restart', 'control'].includes(events[i].kind)) {
          stop = ticks[i] + Math.round(.6 * TICK_HZ)
          break
        }
      }
    }
    stop = Math.min(end, stop)
    if (last && tick <= last.end) {
      if (goal) last.event = event
      last.end = Math.max(last.end, stop)
    } else clips.push({ event, start: Math.max(start, last?.end ?? 0), end: stop })
  }
  return clips
}

type Recording = Omit<Replay, 'frames'> & { frames: (Pose & { restart?: Restart })[] }
export function timeline<T extends Recording>(replay: T) {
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
  const resultTick = ({ time }: BallPoint) => Math.min(end, Math.ceil(time * TICK_HZ - 1e-9))
  const ticks = events.map(resultTick)
  const cuts = new Set(ticks.filter((_, i) => events[i].kind === 'restart'))
  frames.forEach((frame, i) => {
    if (frame.restart && frame.restart.kind !== frames[i - 1]?.restart?.kind) cuts.add(i)
  })
  const paths: BallPoint[][] = []
  events.forEach((e, i) => {
    if (e.kind !== 'restart' && e.kind !== 'control') (paths[ticks[i]] ??= []).push(e)
  })
  // Frame impacts bend the ball path without changing the event indices.
  if (replay.frameHits?.length) {
    for (const hit of replay.frameHits) (paths[resultTick(hit)] ??= []).push(hit)
    paths.forEach(path => path.sort((a, b) => a.time - b.time))
  }
  const highlights = moments(events, ticks, end)
  let reel: Reel | undefined
  let picked = -1

  function seek(tick: number) {
    reel = undefined
    picked = -1
    clock.restart(match, seed, end)
    clock.step(Math.max(0, tick))
  }

  function returnToMatch() {
    if (!reel) return
    const saved = reel
    seek(saved.tick)
    picked = saved.picked
    clock.setPaused(!saved.resume)
  }

  function playClip({ start, end }: Clip) {
    picked = -1
    clock.restart(match, seed, end)
    clock.step(start)
    clock.setPaused(false)
  }

  function preview(clips: Clip[], resume = !clock.paused) {
    if (!clips.length || reel) return
    reel = { clips, index: 0, tick: clock.tick, picked, resume }
    playClip(clips[0])
  }

  function advance(ms: number) {
    if (clock.paused) return
    clock.advance(ms)
    if (reel && clock.paused) {
      const next = reel.clips[++reel.index]
      if (next) playClip(next)
      else returnToMatch()
    }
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

  // The next observation may already show a new kickoff. Follow the recorded
  // contact and exit points in time order, then hold the last one until the cut.
  function ballPath(frame: Frame, i: number) {
    const a = frames[i], b = frames[i + 1]
    const cut = cuts.has(i + 1)
    const path = paths[i + 1]
    if (!path && !cut) return
    // Touches and line crossings have no height. Interpolate each axis only
    // between points that record it, holding the last value across a cut.
    for (const axis of ['x', 'y', 'z'] as const) {
      let from = a.ball[axis], start = i
      let to: number | undefined, stop = i + 1
      for (const point of path ?? []) {
        const value = point.position[axis]
        if (value === undefined) continue
        const time = point.time * TICK_HZ
        if (time > frame.tick) {
          to = value
          stop = time
          break
        }
        from = value
        start = time
      }
      // Keep the clock's interpolation when no point recorded this axis.
      if (!cut && start === i && to === undefined) continue
      to ??= cut ? from : b.ball[axis]
      const fraction = (frame.tick - start) / (stop - start)
      frame.ball[axis] = from + fraction * (to - from)
    }
  }

  function pose(at?: number): Pose {
    const i = at === undefined ? clock.tick : Math.floor(at)
    const a = frames[i], b = frames[i + 1]
    if (!b || at === i) return a
    const frame = clock.interpolated(at, copyMotion)
    const t = frame.tick - i
    if (!t) return a
    ballPath(frame, i)
    const boots = a.boots.map((boot, j) => {
      const id = a.players[j].id
      const k = b.players[j]?.id === id ? j : b.players.findIndex(p => p.id === id)
      const next = b.boots[k] ?? boot
      const turn = next.phase - boot.phase
      return {
        ...(hasNested(boot) ? structuredClone(boot) : boot),
        x: boot.x + (next.x - boot.x) * t, y: boot.y + (next.y - boot.y) * t,
        phase: boot.phase + Math.atan2(Math.sin(turn), Math.cos(turn)) * t,
      }
    })
    return { ...frame, boots }
  }

  return {
    replay, end, clock, ticks, cuts: cuts as ReadonlySet<number>, seek, jump, eventIndex, pose, advance,
    highlights, preview, returnToMatch, get reel() { return reel },
  }
}

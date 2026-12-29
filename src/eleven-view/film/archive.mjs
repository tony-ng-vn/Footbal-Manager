import { TICK_HZ as HZ } from '../../types.ts'
import { fine } from '../inspector.ts'

export { HZ }
export const fmt = (tick) => fine(Math.floor(tick))
export const playerName = (id) => id.replace('home-', 'City ').replace('away-', 'Liverpool ')

// Review only queries the match archive through the last tick that was
// playable on entry. The same recording can still grow in the background.
export function recording(config, archive, end) {
  const ids = archive.roster.map((p) => p.id)
  if (end < 0 || end > archive.end || ids.length !== 22 || new Set(ids).size !== 22)
    throw Error('No complete match picture yet.')
  return { key: 'eleven-' + config.seed, seed: config.seed, ids, config, archive, end }
}
const check = (ok, message) => {
  if (!ok) throw Error(message)
}
export const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export const find = (frame, id) => frame.players.find((p) => p.id === id)
// Always begin with the owner's own latest recorded decision. An age can point
// between retained observations. It never creates a new observed location.
export function sight(data, at, id, target) {
  const { archive, ids } = data,
    i = ids.indexOf(id),
    tick = Math.floor(at)
  check(
    i >= 0 && id !== target && ids.includes(target) && tick >= 0 && tick <= data.end,
    'Choose two players in the clip.',
  )
  const trace = archive.inspect(tick, i),
    anchor = trace.tick
  const age = trace.tracks.find((t) => t.id === target)?.age ?? null
  const claimed = age === null ? null : anchor - Math.round(age * HZ)
  const rowAt = (t) =>
    archive.traceTick(t) === t && archive.inspect(t, i).tracks.some((q) => q.id === target && q.age === 0)
  let observed = null
  if (claimed !== null) {
    if (claimed >= 0 && claimed <= anchor && rowAt(claimed)) observed = claimed
  } else {
    for (let t = anchor - 1; t >= Math.max(0, anchor - 8 * HZ); t = archive.traceTick(t) - 1) {
      const prior = archive.traceTick(t)
      if (rowAt(prior)) {
        observed = prior
        break
      }
    }
  }
  const base = { anchor, age, claimed, observed }
  if (observed === null) return { ...base, kind: age === null ? 'none' : 'age-only' }
  // Age zero verifies membership only. A shirt on screen is a public
  // position, never a recovered location in the player's private memory.
  return { ...base, kind: age === null ? 'past-only' : age === 0 ? 'now' : 'recorded' }
}

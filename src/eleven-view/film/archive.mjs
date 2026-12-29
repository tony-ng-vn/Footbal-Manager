import { TICK_HZ as HZ } from '../../types.ts'
import { fine } from '../inspector.ts'

export { HZ }
export const fmt = (tick) => fine(Math.floor(tick))
export const playerName = (id) => id.replace('home-', 'City ').replace('away-', 'Liverpool ')

// Review only queries the match archive through the last tick that was
// playable on entry. The same recording can still grow in the background.
export function recording(config, archive, end) {
  const ids = archive.roster.map((p) => p.id)
  if (!Number.isSafeInteger(end) || end < 0 || end > archive.end || ids.length !== 22 || new Set(ids).size !== 22)
    throw Error('No complete match picture yet.')
  return { key: 'eleven-' + config.seed, seed: config.seed, ids, config, archive, end, checked: new WeakMap() }
}
const check = (ok, message) => {
  if (!ok) throw Error(message)
}
export const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export const find = (frame, id) => frame.players.find((p) => p.id === id)

// Reuse the replay reader's packed/dense age check. The native archive checks
// the pose and decision bounds on append. A truncated age tag could still
// become a fresh observation through bitwise coercion. Check only packets
// opened for private evidence and let the native inspector decode the row.
function completeAges({ ages, rows, count }, n) {
  if (!(ages instanceof Uint8Array) || !(rows instanceof Int32Array)) return false
  const header = n + Math.ceil((n * n) / 4)
  let used = 0
  for (let k = 0; k < count; k++) {
    if (rows[k] < 0) continue
    const offset = rows[count + k]
    if (offset < 0) {
      if (~offset !== used || used + n * n > ages.length) return false
      for (let i = 0; i < n; i++) if (ages[used + i * n + i] !== 255) return false
      used += n * n
      continue
    }
    if (offset !== used || used + header > ages.length) return false
    used += header
    for (let i = 0; i < n; i++) {
      if (ages[offset + i] !== used - offset - header) return false
      for (let j = 0; j < n; j++) {
        const bit = i * n + j
        const tag = (ages[offset + n + (bit >> 2)] >> ((bit % 4) * 2)) & 3
        if (i === j && tag !== 3) return false
        if (tag === 2) {
          if (used >= ages.length || ages[used] < 2 || ages[used] === 255) return false
          used++
        }
      }
    }
  }
  return used === ages.length
}

export function canInspect(data, t) {
  if (!Number.isSafeInteger(t) || t < 0 || t > data.end) return false
  const p = data.archive.packet(data.archive.traceTick(t))
  if (!data.checked.has(p)) data.checked.set(p, completeAges(p, data.ids.length))
  return data.checked.get(p)
}

// A seed can be replayed after a tactics or engine change. Never silently
// place yesterday's drawing on a different arrangement of shirts.
export function pictureKey(data, at) {
  const { players, ball } = data.archive.frame(Math.floor(at))
  return JSON.stringify([ball.x, ball.y, ball.z, ...players.map((p) => [p.id, p.x, p.y])])
}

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
  const unavailable = { kind: 'unavailable', anchor: tick, age: null, claimed: null, observed: null }
  if (!canInspect(data, tick)) return unavailable
  const trace = archive.inspect(tick, i),
    anchor = trace.tick
  const age = trace.tracks.find((t) => t.id === target)?.age ?? null
  const claimed = age === null ? null : anchor - Math.round(age * HZ)
  const rowAt = (t) =>
    archive.traceTick(t) === t &&
    canInspect(data, t) &&
    archive.inspect(t, i).tracks.some((q) => q.id === target && q.age === 0)
  let observed = null
  if (claimed !== null) {
    if (!Number.isInteger(claimed) || claimed < 0 || claimed > anchor) return unavailable
    if (rowAt(claimed)) observed = claimed
  } else {
    for (let t = anchor - 1; t >= Math.max(0, anchor - 8 * HZ); t = archive.traceTick(t) - 1) {
      const prior = archive.traceTick(t)
      if (prior < anchor - 8 * HZ) break
      if (!canInspect(data, prior)) return unavailable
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

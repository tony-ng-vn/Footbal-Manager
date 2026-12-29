const valid = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y)
const point = ({ x, y }) => ({ x, y })
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v))

function nearest(players, team, a, b = a) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  let gap = Infinity,
    blocker = null
  for (const p of players) {
    if (p.team === team) continue
    if (!valid(p)) return null
    const t = length2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2)) : 0
    const d = distance(p, t === 1 ? b : { x: a.x + t * dx, y: a.y + t * dy })
    if (d < gap || (d === gap && p.id < blocker)) {
      gap = d
      blocker = p.id
    }
  }
  return blocker == null ? null : { gap, blocker }
}

export function lane(frame, fromId, toId) {
  const a = frame?.players?.find((p) => p.id === fromId)
  const b = frame?.players?.find((p) => p.id === toId)
  if (!valid(a) || !valid(b)) return null
  const hit = nearest(frame.players, a.team, a, b)
  return hit && { ...hit, from: point(a), to: point(b) }
}

function signed(delta) {
  const value = Math.abs(delta).toFixed(1)
  return value === '0.0' ? '0.0 m' : (delta > 0 ? '+' : '-') + value + ' m'
}

export function propose(frame, playerId, pointOrMeters = 3) {
  const p = frame?.players?.find((q) => q.id === playerId)
  if (!valid(p) || !valid(frame.ball)) return null
  const from = point(p)
  let target = pointOrMeters
  const numeric = typeof target === 'number'
  if (numeric) {
    if (!Number.isFinite(target) || target < 0) return null
    target = { x: p.x, y: p.y + (p.y < 0 ? -target : target) }
  }
  if (!valid(target)) return null
  const to = { x: clamp(target.x, 52.5), y: clamp(target.y, 34) }
  const before = nearest(frame.players, p.team, from)
  const after = nearest(frame.players, p.team, to)
  if (!before || !after) return null
  const clearance = after.gap - before.gap
  const ballDistance = distance(to, frame.ball) - distance(from, frame.ball)
  const tie = numeric && p.y === 0 ? ' (equal sides, chose +y)' : ''
  return {
    from,
    to,
    clearance,
    ballDistance,
    gain: 'Nearest opponent gap ' + signed(clearance) + tie,
    cost: 'Distance to ball ' + signed(ballDistance),
  }
}

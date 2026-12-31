import { dist as distance, HZ, playerName } from './archive.mjs'

// Decide at the first sampled tick with the control on record.
export function findScenes({ archive, end: through }) {
  const events = archive.events
  const scenes = []
  for (const [i, event] of events.entries()) {
    if (event.kind !== 'control') continue
    const focus = Math.ceil(event.time * HZ - 1e-9)
    if (focus > through) continue
    const { players } = archive.frame(focus)
    const p = players.find((q) => q.id === event.player)
    if (!p || p.keeper) continue
    const rivals = players.filter((q) => q.team !== p.team)
    const gap = (q) => Math.min(...rivals.map((r) => distance(q, r)))
    const pressure = gap(p)
    if (pressure > 3) continue
    const option = players
      .filter((q) => q.team === p.team && q !== p && !q.keeper)
      .sort((a, b) => distance(p, a) - distance(p, b))[0]
    if (!option || distance(p, option) > 10 || gap(option) < 2) continue
    const prefix = { time: event.time, pressure, range: distance(p, option), clearance: gap(option) }
    const end = Math.min(through, focus + 1.5 * HZ)
    const after = []
    for (let j = i + 1; j < events.length && events[j].time <= end / HZ; j++) {
      const { time, kind, player } = events[j]
      if (time > focus / HZ && player && (kind === 'touch' || kind === 'strike'))
        after.push({ time, kind, player })
    }
    scenes.push({
      id: `${p.id}-${focus}`,
      title: playerName(p.id) + ' under pressure',
      start: Math.max(0, focus - HZ),
      focus,
      end,
      player: p.id,
      target: option.id,
      evidence: { prefix, after },
    })
  }
  return scenes
}

// A later contact by an opponent need not mean they won possession.
// Compare who touched it using the same time window for both passages.
export function outcome(scene) {
  const team = scene.player.split('-')[0]
  if (scene.end - scene.focus < 1.5 * HZ || !scene.evidence.after.length) return null
  const next = scene.evidence.after.find((e) => e.player !== scene.player)
  if (!next) return 'same player'
  return next.player.split('-')[0] === team ? 'teammate' : 'opponent'
}

// First match only the pre-existing geometry. Require a different recorded
// consequence before offering a comparison. Keep chronological ties.
export function similar(choices, scene) {
  const a = scene.evidence.prefix
  const score = ({ evidence: { prefix: b } }) =>
    Math.hypot(a.pressure - b.pressure, a.range - b.range, a.clearance - b.clearance)
  const previous = outcome(scene)
  if (!previous) return null
  return (
    choices
      .filter((s) => s.end < scene.start || s.start > scene.end)
      .filter((s) => score(s) <= 2)
      .filter((s) => outcome(s) && outcome(s) !== previous)
      .sort((x, y) => score(x) - score(y))[0] ?? null
  )
}

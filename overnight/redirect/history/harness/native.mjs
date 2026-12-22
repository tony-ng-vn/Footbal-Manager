// Separate process with no research tap or intervention.
import { match, reference } from '../../../src/eleven/match.ts'
import { play } from '../../../src/small-match/index.ts'
import { createHash } from 'node:crypto'
const digest = v => createHash('sha256').update(JSON.stringify(v)).digest('hex')
export function control(g) {
  if (g.size === 3) {
    const { frames, events, frameHits } = play(g.seed, g.seconds)
    return digest([frames, events, frameHits ?? [], []])
  }
  const frames = [], events = [], hits = [], changes = []
  for (const s of match(reference(g.seed), { seconds: g.seconds })) {
    frames.push(s.frame)
    events.push(...s.events)
    if (s.frameHits) hits.push(...s.frameHits)
    changes.push(...s.changes)
  }
  return digest([frames, events, hits, changes])
}
const games = [{ size: 11, seed: 2201, seconds: 18 }, { size: 3, seed: 83167, seconds: 12 }]
console.log(JSON.stringify(games.map(game => ({ game, hash: control(game) }))))

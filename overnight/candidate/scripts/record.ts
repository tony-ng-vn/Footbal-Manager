import { match, type Fixture, type MatchSample } from '../../../src/eleven/match.ts'
import { substeps } from '../../../src/small-match/engine.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'
import type { Opening } from '../integration/recording.ts'
import { noContactRuns, passages } from '../integration/passage.ts'
import { timeline } from '../../../src/match-view/timeline.ts'
import { cases, fixtureAt } from './fixtures.ts'

// Use Watch's picture and request layout. The original opening stops at tick
// 399. Here the endpoint is inclusive and public restarts have their own origin.
// Keep the short prefix in memory only. No replay input enters a brain.
type Eyes = Opening['frames'][number]['beliefs'][number] & {
  announced: boolean
  visibleRivals: number[]
}
type Picture = Omit<Opening['frames'][number], 'beliefs'> & { beliefs: Eyes[] }
export type Recording = Omit<Opening, 'frames'> & { frames: Picture[] }

export function record(config: Fixture, seconds: number, audit?: (s: MatchSample) => void): Recording {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 50) throw new RangeError('Use a short prefix.')
  const end = seconds * hz
  const frames: Picture[] = [], requests: Opening['requests'] = []
  const events: Opening['events'] = [], frameHits: Opening['frameHits'] = []
  const turns = new Float32Array((end + 1) * substeps * 3)
  let eyes: Eyes[] = []
  for (const sample of match(config, {
    seconds,
    observe({ tick, self, gaze, ball, others, restart }) {
      if (tick !== frames.length) throw new Error('Misaligned observation')
      const teammates: number[] = [], visibleRivals: number[] = []
      for (const p of others) if (p.age === 0)
        (p.team === self.team ? teammates : visibleRivals).push(p.number)
      eyes.push({ self: { ...self }, gaze, ball: ball && { ...ball }, teammates, visibleRivals, announced: !!restart })
    },
    turn(step, x, y, z) { turns.set([x, y, z], step * 3) },
  })) {
    const { intents, ...picture } = sample.frame
    if (picture.tick !== frames.length || eyes.length !== 22 || picture.players.length !== eyes.length ||
        picture.players.some((p, i) => p.id !== eyes[i].self.id))
      throw new Error('Roster or clock mismatch')
    frames.push({ ...picture, beliefs: eyes })
    requests.push(intents)
    events.push(...sample.events)
    if (sample.frameHits) frameHits.push(...sample.frameHits)
    audit?.(sample)
    eyes = []
  }
  if (frames.length !== end + 1) throw new Error('Incomplete prefix')
  return { seed: config.seed, direction: config.homeDirection, kickoff: config.opening,
    frames, requests, roster: frames[0].players, events, frameHits, turns, end }
}

export function session(index = 0, audit?: (s: MatchSample) => void) {
  const config = fixtureAt(index)
  const replay = record(config, cases[index].seconds, audit)
  return { config, replay, reel: timeline(replay), plays: passages(replay), misses: noContactRuns(replay) }
}

export type Lab = ReturnType<typeof session>

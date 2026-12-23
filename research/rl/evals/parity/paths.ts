// The two ways to play a learned team, for parity checks.
// - The game path: what the browser runs. 11v11 goes through `record()`, the
//   generator the match worker drives, with the worker's own options. 3v3 goes
//   through the Match Lab builder.
// - The research path: the RL harness (research/rl/core/arena.ts) playing the
//   frozen research modules from the equivalent TeamSpecs.
// Both return the events and the final frame, hashed the way tools/play-match.ts hashes them.
import { createHash } from 'node:crypto'
import { reference } from '../../../../src/eleven/match.ts'
import { record } from '../../../../src/eleven/recording.ts'
import { learnedOptions, withLearned } from '../../../../src/learned/eleven.ts'
import type { Format, Teams } from '../../../../src/learned/types.ts'
import type { MatchEvent, MatchFrame } from '../../../../src/small-match/model.ts'
import { play11, play3 } from '../../core/arena.ts'
import { toSpec } from './presets.ts'

export type Outcome = { events: MatchEvent[], final: MatchFrame }
export type Hashes = { eventHash: string, finalHash: string, score: [number, number], events: number }
export const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex')
export const hashes = ({ events, final }: Outcome): Hashes =>
  ({ eventHash: digest(events), finalHash: digest(final), score: final.score, events: events.length })

// 11v11 length is given as the half, so the change of ends is part of every check.
export async function gamePath(format: Format, teams: Teams, seed: number, seconds: number): Promise<Outcome> {
  if (format === '11v11') {
    const fixture = withLearned({ ...reference(seed), halfSeconds: seconds / 2 }, teams)
    const events: MatchEvent[] = []
    let final: MatchFrame | undefined
    for (const packet of record(fixture, undefined, learnedOptions(fixture.learned))) {
      events.push(...packet.events)
      if (packet.final) final = packet.final
    }
    return { events, final: final! }
  }
  const { watchLearned } = await import('../../../../src/learned/small.ts')
  const replay = watchLearned(seed, seconds, teams)
  const { beliefs: _, ...final } = replay.frames.at(-1)! // the inspector's copies, not part of the match
  return { events: replay.events, final }
}

export async function researchPath(format: Format, teams: Teams, seed: number, seconds: number): Promise<Outcome> {
  const [home, away] = [toSpec(format, teams[0], 0), toSpec(format, teams[1], 1)]
  const played = format === '11v11'
    ? await play11(home, away, seed, { halfSeconds: seconds / 2, events: true, frames: [seconds, seconds] })
    : await play3(home, away, seed, { seconds, events: true, frames: [seconds, seconds] })
  return { events: played.events!, final: played.frames!.at(-1)! }
}

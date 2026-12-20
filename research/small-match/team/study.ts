import type { SupportProfile } from '../../../src/small-match/team.ts'
import { compete, type Lab } from './competition.ts'

// Freeze the incumbent here so later changes to game defaults do not change
// the meaning of this comparison. Only off-ball positioning varies.
const baseline = { range: 7, depth: .42 }
const challengers: Record<string, SupportProfile> = {
  shorter: { ...baseline, range: 5 },
  longer: { ...baseline, range: 9 },
  higher: { ...baseline, depth: .25 },
  deeper: { ...baseline, depth: .60 }
}
const rank = (a: { difference: number }, b: { difference: number }) => b.difference - a.difference

export function study(lab: Lab) {
  const training = compete(lab, {
    candidates: challengers, opponents: { baseline }, seeds: [1601, 1602, 1603, 1604]
  })
  // Stable sorting keeps the declared order on training ties, then the
  // training order on development ties. The baseline is always reported.
  const finalists = training.toSorted(rank).slice(0, 2)
  const shortlist = Object.fromEntries(finalists.map(({ candidate }) => [candidate, challengers[candidate]]))
  const development = compete(lab, {
    candidates: { ...shortlist, baseline }, opponents: { intermediate: { range: 8, depth: .5 } },
    seeds: [1701, 1702, 1703, 1704]
  })
  const selected = development.filter(row => row.candidate !== 'baseline').sort(rank)[0].candidate
  const seeds = [1801, 1802, 1803, 1804, 1805, 1806, 1807, 1808]
  const heldOut = compete(lab, {
    candidates: { [selected]: challengers[selected], baseline },
    opponents: { compact: { range: 5.5, depth: .64 }, stretched: { range: 10, depth: .24 } },
    seeds
  })
  // Keep both sides and opponents together. Four games per profile share
  // each opening, so they are not four independent samples.
  const bySeed = seeds.map(seed => {
    let delta = 0
    for (const row of heldOut) {
      for (const game of row.games) {
        if (game.seed === seed) delta += (row.candidate === selected ? 1 : -1) * (game.scored - game.conceded)
      }
    }
    return { seed, delta }
  })
  return { training, development, selected, heldOut, bySeed }
}

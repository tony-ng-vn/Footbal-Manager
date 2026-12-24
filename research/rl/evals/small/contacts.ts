// Who takes a team's contacts: the busiest player's share of strikes and touches,
// and contacts per game, for the hand-written team, the control and the champion.
// Development openings 1,120,000,000-029 against the held-out team i mod 5, both sides.
//   node research/rl/evals/small/contacts.ts
import { play3 } from '../../core/arena.ts'
import { heldOut } from './lib.ts'
import { byId } from './policies.ts'

for (const id of ['hand-written', 'shoot-from-anywhere', 'league-champion']) {
  const spec = byId(id).spec
  let share = 0, contacts = 0, games = 0
  for (let i = 0; i < 30; i++) {
    const seed = 1_120_000_000 + i, opponent = heldOut[i % heldOut.length]
    for (const side of [0, 1] as const) {
      const played = await play3(side === 0 ? spec : opponent, side === 0 ? opponent : spec, seed, { events: true })
      const count = new Map<string, number>()
      for (const e of played.events!)
        if (e.team === side && (e.kind === 'strike' || e.kind === 'touch')) count.set(e.player!, 1 + (count.get(e.player!) ?? 0))
      const total = [...count.values()].reduce((a, b) => a + b, 0)
      if (total) share += Math.max(...count.values()) / total
      contacts += total
      games++
    }
  }
  console.log(JSON.stringify({ id, games, busiestShare: +(share / games).toFixed(3), contactsPerGame: +(contacts / games).toFixed(1) }))
}

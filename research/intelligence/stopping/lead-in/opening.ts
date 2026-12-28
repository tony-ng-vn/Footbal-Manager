import assert from 'node:assert/strict'
import { sightInput } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession, type Sample, type World } from '../../../../src/possession.ts'

function view(sample: Sample, id: string) {
  const seen = sample.decisions.find(d => d.seen.self.id === id)?.seen
  assert(seen, 'Missing sighting for ' + id)
  return seen
}

// The 200 ms lead-in supplies only the release world and past sightings.
// Every policy gets its own six seconds from release. The caller supplies
// any remaining run separately, after the sightings are fixed.
export function opening(seed: number, priorTicks = 4): { world: World, sights: number[][] } {
  if (!Number.isInteger(priorTicks) || priorTicks < 0 || priorTicks > 4) {
    throw new RangeError('Expected zero to four prior run ticks')
  }
  const start = passStart(seed)
  const options = passOptions(4, priorTicks)
  const [passer, receiver, defender] = start.players
  assert(start.players.length === 3 && passer.id === options.passerId && receiver.id === 'home-7'
    && defender.id === options.runnerId && passer.team === receiver.team && defender.team !== passer.team,
    'Expected the 2v1 pass roles')

  const prefix = recordPossession(start, options, options.waitTicks)
  const release = prefix[options.waitTicks]
  // Without a contact there is no hidden touch or control history to carry over.
  assert(release?.frame.tick === 4 && !release.touches.length && !release.control, 'Expected a touch-free opening')
  for (const sample of prefix) {
    assert.deepEqual(sample.ball, start.ball)
    for (const player of [passer, receiver]) {
      const p = view(sample, player.id).self
      assert(p.x === player.x && p.y === player.y && p.vx === 0 && p.vy === 0, 'Expected a stationary pass lane')
    }
  }
  const sights = [0, 2, 4].map(i => sightInput(view(prefix[i], passer.id)))
  assert(sights.every(x => x.length === 6 && x.every(Number.isFinite)), 'Expected six visible pass features')

  // Display frames retain speed only. Each runner's own observation keeps
  // both velocity components and facing before the release decision acts.
  const players = start.players.map(({ id }) => ({ ...view(release, id).self }))
  return { world: { players, ball: structuredClone(release.ball) }, sights }
}

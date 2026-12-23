// The finishing arms in 11v11, built by the game's own learned runtime (src/learned) from the same
// preset JSON the game page loads. Nothing here re-implements the finisher: the eval plays the code
// the game ships. Research only.
import { readFileSync } from 'node:fs'
import type { Tune } from '../../../../src/eleven/decisions.ts'
import { learnedOptions } from '../../../../src/learned/eleven.ts'
import { check, type Descriptor } from '../../../../src/learned/types.ts'

export type ArmName = 'hand' | 'finisher' | 'finisher-legal' | 'place' | 'place+finisher'
const preset = (name: string): Descriptor =>
  check(JSON.parse(readFileSync(new URL(`../../../../src/learned/presets/11v11/${name}.json`, import.meta.url), 'utf8')), '11v11')

// `finisher` is 07's forward trained without the leg limit, the leg the game has. `finisher-legal` is
// the one trained under the limit (the game's `finisher` preset). `place+finisher` puts the unlimited
// forward's correction on top of the hand-written forward with placeContact on.
export function descriptor(arm: ArmName): Descriptor | undefined {
  if (arm === 'hand') return
  if (arm === 'finisher') return preset('finisher-unlimited')
  if (arm === 'finisher-legal') return preset('finisher')
  if (arm === 'place') return preset('place-contact')
  const f = preset('finisher-unlimited')
  return check({ ...f, name: 'place-finisher', label: 'Placed finisher', brain: { ...f.brain, placeContact: true } }, '11v11')
}

// The match's per-team wrapper for the candidate team, or nothing for the hand-written team.
export function finishingOptions(arm: ArmName): Tune | undefined {
  const d = descriptor(arm)
  return d ? learnedOptions([d, null]).tune?.[0] : undefined
}

// Learned modules by name. Each factory returns hooks the hand-written brain
// already has. None moves a player, places the ball or adds an effect.
import type { Factory, ModuleName } from '../types.ts'
import { create as gaze } from './gaze.ts'
import { create as offball } from './offball.ts'
import { create as passValue } from './pass-value.ts'
import { create as pressOrCover } from './press-or-cover.ts'
import { create as releaseTiming } from './release-timing.ts'
import { create as teamDna } from './team-dna.ts'

export const factories: Partial<Record<ModuleName, Factory>> = {
  'pass-value': passValue,
  'release-timing': releaseTiming,
  'press-or-cover': pressOrCover,
  offball,
  gaze,
  'team-dna': teamDna,
}

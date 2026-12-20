import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { columns, controller, type Model } from './policy.ts'
import { random, type Attention } from './attention.ts'
import { rng } from '../../src/random.ts'

const checkpoint = JSON.parse(readFileSync(new URL('results/model.json', import.meta.url), 'utf8'))
assert.deepEqual(checkpoint.columns, columns)
export const models: Record<string, Model> = checkpoint.models
export const selected: string = String(checkpoint.selected)
export const learned = (seed = selected) => controller(models[seed])

// Evaluation randomness has a private stream, separate from opening generation.
// No policy is passed a world seed.
export function randomActor(i: number): Attention {
  return random(90_000_000 + i)
}
export function oneRandomLook(i: number): Attention {
  const draw = rng(91_000_000 + i)
  const when = Math.floor(8 * draw()), direction = draw() < .5 ? -1 : 1
  return { decide: (_, j) => j === when ? direction : 0 }
}

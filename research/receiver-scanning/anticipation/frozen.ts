import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Model } from '../policy.ts'
import { attention, columns } from './policy.ts'
import { seeds } from './scenarios.ts'

const checkpoint = JSON.parse(readFileSync(new URL('results/model.json', import.meta.url), 'utf8'))
assert.deepEqual(checkpoint.columns, columns)
export const models: Record<number, Model> = checkpoint.models
export const selected: number = checkpoint.selected
assert.deepEqual(Object.keys(models).map(Number), seeds)
assert.ok(seeds.includes(selected))
export const candidate = (seed = selected) => attention(models[seed])

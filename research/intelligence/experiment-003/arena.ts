// Experiment 003 only. Generate two hooks in a private, pinned copy of the
// possession module. Keep the game, contact law and stopping rule untouched.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { publish } from '../../../simulation-engine/batch.ts'
import type { finishPossession, Observation, Sample, World } from '../../../src/possession.ts'

type Approach = NonNullable<Parameters<typeof finishPossession>[1]>
export type Intent = Sample['decisions'][number]['intent'] & { swing?:number }
export type Adjust = (seen:Observation, intent:Intent, tick:number) => Intent

const root = new URL('../../../', import.meta.url)
const source = readFileSync(new URL('src/possession.ts', root), 'utf8')
assert.equal(hash('sha256', source), '7c2b0798b7224b1398d05a21e05bbbb480c71e10568207c1a58ad0e1c6d973d6',
  'Possession changed. Review the two research hooks and rerun replay parity before updating the pin.')
const moduleText = source.replaceAll("from './", "from '../../src/")
  .replace('type Intent = {', 'type Intent = { swing?: number,')
  .replace('type Approach = {', 'type Approach = { adjust?: (seen: Observation, intent: Intent, tick: number) => Intent,')
  .replace('return { seen, intent }', `if (!done && !lastContact && approach?.adjust && p.id === approach.passerId) {
        intent = approach.adjust(structuredClone(seen), intent, tick)
        if (intent.swing !== undefined && !(intent.swing >= 7 && intent.swing <= 11)) {
          throw new RangeError('Expected swing between 7 and 11 m/s')
        }
      }
      return { seen, intent }`)
  .replace("presets['Ground pass'].speed", "intent.swing ?? presets['Ground pass'].speed")

const dir = new URL('artifacts/experiment-003/', root)
mkdirSync(dir, { recursive:true })
const path = new URL('possession.ts', dir)
publish(fileURLToPath(path), moduleText)
const arena: {finishPossession:(world:World, options:Approach & {adjust?:Adjust}, samples?:Sample[]) => Sample}
  = await import(path.href)

export function play(world:World, options:Approach, adjust?:Adjust, samples?:Sample[]):Sample {
  return arena.finishPossession(world, { ...options, adjust }, samples)
}

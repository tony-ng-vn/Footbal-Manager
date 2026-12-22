import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { collect, free, type Study } from './study.ts'
import { compare } from './compare.ts'
import { negatives } from './controls.ts'

const [mode, ...args] = process.argv.slice(2)
const print = (value: unknown) => console.log(JSON.stringify(value))
if (mode === 'compare') {
  assert.equal(args.length, 2, 'Supply two reports')
  const [a, b]: Study[] = args.map(p => JSON.parse(readFileSync(p, 'utf8')))
  const verdict = compare(a, b)
  print(verdict)
  if (verdict.safety !== 'retained' || verdict.diagnostic?.passed === false) process.exitCode = 1
} else if (mode === 'controls') {
  assert.equal(args.length, 0)
  print(negatives())
} else if (mode === 'free') {
  assert.equal(args.length, 1, 'Choose one panel')
  print(free(args[0]))
} else {
  assert.equal(args.length, 0, 'No seed overrides')
  print(collect(mode))
}

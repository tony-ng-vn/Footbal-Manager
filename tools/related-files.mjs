import { relative, resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { localImporters } from './local-imports.ts'

const { tests, inputs } = JSON.parse(readFileSync(0, 'utf8'))
const importers = localImporters(tests)
// Walk in reverse so cycles and shared imports only need one visit.
const affected = new Set(inputs.map(path => resolve(path)))
for (const file of affected) {
  if (!importers.has(file)) {
    console.warn('No test import path for %s. Running the full suite.', relative('.', file))
    for (const test of tests) affected.add(test)
    break
  }
  for (const parent of importers.get(file)) affected.add(parent)
}
const selected = tests.filter(test => affected.has(test))
process.stdout.write(JSON.stringify(selected))

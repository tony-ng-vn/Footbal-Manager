import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readRows } from './json-lines.ts'

test('archive scans handle long records, blank lines, UTF-8 and a missing final newline', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'rows-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'rows.jsonl')
  const rows = [{ seed: 4, label: '\u00e9'.repeat(90000) }, { seed: 9 }]
  writeFileSync(file, rows.map(row => JSON.stringify(row)).join('\r\n\r\n'))
  const loaded = []
  for await (const row of readRows(file)) loaded.push(row)
  assert.deepEqual(loaded, rows)
  writeFileSync(file, '{"seed":1}\n{"seed":')
  await assert.rejects(async () => {
    for await (const row of readRows<{ seed: number }>(file)) assert.equal(row.seed, 1)
  }, SyntaxError)
})

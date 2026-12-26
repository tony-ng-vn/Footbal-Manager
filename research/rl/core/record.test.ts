import assert from 'node:assert/strict'
import { test } from 'node:test'
import { record, recordClips, type RecordRequest } from './record.ts'
import { seeds } from './seeds.ts'

test('comparison clips share frames only for identical matches and retain their own presentation', async () => {
  const team = { label: 'plain' }
  const match: RecordRequest = { env: '3v3', seed: seeds('00-smoke', 'demo', 1)[0], home: team, away: team, to: 1 }
  const outputs = [
    { file: 'a', request: { ...match, caption: 'A', focus: ['a'], label: 'first' } },
    { file: 'b', request: { ...match, gaze: true } },
    { file: 'c', request: { ...match, label: 'third' } },
    { file: 'd', request: { ...match, from: .5 } },
  ]
  const saved = new Map<string, Awaited<ReturnType<typeof record>>>()
  await recordClips(outputs, (file, replay) => saved.set(file, replay))
  assert.equal(saved.get('a')!.frames, saved.get('c')!.frames)
  for (const { file, request } of outputs) assert.deepEqual(saved.get(file), await record(request))

  const labels: (string | undefined)[] = []
  await recordClips(outputs.map(o => ({ ...o, file: 'same' })), (_, r) => labels.push(r.meta.label))
  assert.deepEqual(labels, ['first', undefined, 'third', undefined])
})

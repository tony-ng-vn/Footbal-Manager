import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { board } from '../tools/coordinate.ts'

test('the inbox preserves staged and unstaged work and never replaces concurrent replies', t => {
  const dir = mkdtempSync(join(tmpdir(), 'football-board-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim()
  git('init', '-q', '-b', 'feature')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'commit.gpgSign', 'false')
  git('init', '--bare', '-q', 'remote.git')
  git('remote', 'add', 'origin', join(dir, 'remote.git'))
  git('commit', '-q', '--allow-empty', '-m', 'fixture')
  git('push', 'origin', 'HEAD:refs/heads/coordination', 'HEAD:refs/heads/feature')
  const file = join(dir, 'play')
  writeFileSync(file, 'staged')
  git('add', 'play')
  writeFileSync(file, 'unstaged')
  writeFileSync(join(dir, 'local'), 'mine')
  const fetchHead = join(dir, '.git', 'FETCH_HEAD')
  writeFileSync(fetchHead, 'original')
  const work = () => [git('status', '--porcelain', '--branch'), git('rev-parse', 'HEAD'), git('write-tree'),
    readFileSync(file, 'utf8'), readFileSync(join(dir, 'local'), 'utf8'), readFileSync(fetchHead, 'utf8')]
  const before = work()
  const inbox = board(dir, () => Date.parse('2026-12-20T01:03:00Z'))
  const initial = inbox.read()
  const request = { to: ['character', 'ui'], issued: '2026-12-20T01:00:00Z', review: '2026-12-20T05:00:00Z',
    depends: [], replaces: [], text: 'Read only $(touch unexpected) and report.' }
  const current = inbox.add(initial, 'orders/rig.json', request)
  const ack = { status: 'ack', at: '2026-12-20T01:03:00Z', branch: 'feature', head: git('rev-parse', 'HEAD'), text: 'Seen.' }
  const receipt = 'reports/rig/ui/0001.json'
  const first = inbox.add(current, receipt, ack)
  // Two writers read the same original revision. Only the second push must retry.
  const both = inbox.add(current, 'reports/rig/character/0001.json', ack)
  assert.throws(() => inbox.add(current, receipt, { ...ack, text: 'Replacement' }), /exists|collision/)
  assert.equal(git('show', both.sha + ':' + receipt), JSON.stringify(ack, null, 2))
  assert.equal(inbox.view(both, 'ui', first.sha)[0].changed, false)
  assert.equal(inbox.view(both, 'character', first.sha)[0].changed, true)
  assert.throws(() => inbox.add(both, 'reports/rig/ai/0001.json', ack), /recipient/)
  assert.throws(() => inbox.add(both, 'orders/../play', request), /path/)
  assert.throws(() => inbox.add(both, 'reports/rig/ui/0003.json', ack), /sequence/)
  assert.throws(() => inbox.add(both, 'orders/stale.json', { ...request, review: '2026-12-20T01:01:00Z' }), /expired/)
  assert.throws(() => inbox.add(both, 'orders/other.json', { ...request, depends: ['absent'] }), /reference/)
  const waiting = inbox.add(both, 'orders/check.json', { ...request, depends: ['rig'] })
  const seen = inbox.add(waiting, 'reports/check/ui/0001.json', ack)
  assert.throws(() => inbox.add(seen, 'reports/check/ui/0002.json', { ...ack, status: 'done' }), /dependency/)
  assert.deepEqual(work(), before)
})

test('deadlines, moved heads, dependencies and replacements are visible independently', () => {
  const inbox = board('.')
  const request = { to: ['ai'], issued: '2026-12-20T01:00:00Z', review: '2026-12-20T05:00:00Z',
    depends: [], replaces: [], text: 'Check the saved policy.' }
  const snapshot = { sha: 'a'.repeat(40), heads: new Map([['lab', 'a'.repeat(40)]]),
    files: new Map<string, unknown>([['orders/model.json', request],
      ['orders/test.json', { ...request, depends: ['model'] }]]) }
  const view = () => inbox.view(snapshot, 'ai', undefined, Date.parse('2026-12-20T03:00:00Z'))
  assert.equal(view()[0].status, 'unacknowledged')
  assert.equal(view()[0].late, true)
  assert.deepEqual(view()[1].waiting, ['model'])
  const reply = { at: '2026-12-20T01:10:00Z', status: 'ack', branch: 'lab', head: 'bbbbbbb', text: 'Received.' }
  snapshot.files.set('reports/model/ai/0001.json', reply)
  snapshot.files.set('reports/model/ai/0002.json', { ...reply, status: 'blocked', text: 'Need the solver.' })
  assert.equal(view()[0].status, 'blocked')
  assert.equal(view()[0].moved, true)
  snapshot.files.set('reports/model/ai/0003.json', { ...reply, status: 'done' })
  assert.deepEqual(view()[1].waiting, [])
  // A second completion can verify integration without reopening the task.
  const follow = 'reports/model/ai/0004.json'
  const reopen = { ...reply, status: 'progress', text: 'From another project.' }
  assert.throws(() => inbox.add(snapshot, follow, reopen), /sequence/)
  // A writer using the contents API can append a stale status. No reader
  // can remove that immutable file or reuse its sequence number.
  snapshot.files.set(follow, reopen)
  assert.equal(view()[0].status, 'done')
  assert.equal(view()[0].reports, 4)
  assert.deepEqual(view()[0].ignoredAfterDone, [follow])
  assert.deepEqual(view()[1].waiting, [])
  const correction = 'reports/model/ai/0005.json'
  snapshot.files.set(correction, { ...reply, status: 'done', text: 'Confirmed in the integrated match.' })
  assert.equal(view()[0].reports, 5)
  assert.deepEqual(view()[0].ignoredAfterDone, [follow])
  assert.equal(view()[0].last?.text, 'Confirmed in the integrated match.')
  assert.deepEqual(view()[1].waiting, [])
  assert.equal(inbox.view(snapshot, 'ai', undefined, Date.parse('2026-12-20T05:00:00Z'))[1].expired, true)
  snapshot.files.set('orders/updated.json', { ...request, replaces: ['test'] })
  assert.equal(view().find(row => row.id === 'test')?.replacedBy, 'updated')
})

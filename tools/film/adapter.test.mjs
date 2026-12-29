import { test } from 'node:test'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { createStaffMiddleware } from './adapter.mjs'
import { readQuestion, readIntent, codexArgs, promptFor, clientOptions, decodeEvents } from './intent.mjs'

const sample = { action: 'wider', player: 'home-8', amount: 3 }
const request = JSON.stringify({ question: 'What if he stood wider?' })
const staffHeaders = { 'content-type': 'application/json', 'x-film-staff': 'opted-in' }

async function testServer(t, ask) {
  const middleware = createStaffMiddleware({ ask, connected: async () => true })
  const s = createServer(async (req, res) => {
    if (await middleware(req, res)) return
    res.end('Viewer')
  })
  s.listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => {
    s.closeAllConnections()
    s.close()
  })
  const base = 'http://127.0.0.1:' + s.address().port
  const post = (body = request, headers = {}, other = {}) =>
    fetch(base + '/__staff/intent', {
      method: 'POST',
      body,
      headers: { ...staffHeaders, origin: base, ...headers },
      ...other,
    })
  return { base, post }
}

test('request contains only a bounded question, even with an attempted data attachment', () => {
  assert.equal(readQuestion({ question: '  How did they get out?  ' }), 'How did they get out?')
  for (const body of [
    null,
    [],
    {},
    1,
    { question: 'hello', clip: 'mine' },
    { question: 'pass', history: [] },
    { question: '?', tick: 100 },
    { question: '?', player: 'home-6' },
    { question: '?', key: null },
  ])
    assert.equal(readQuestion(body), null)
  for (const question of [
    null,
    42,
    '',
    ' '.repeat(20),
    'x'.repeat(361),
    'Q.\nJSON',
    '{"frames":1}',
    '/Users/test/a',
    'https://example.com',
    'Bearer TEST',
    'api_key=madeup',
  ])
    assert.equal(readQuestion({ question }), null)
})

test('CLI inputs isolate actions and provide no app history or file root', () => {
  const q = 'Where did we run out of space?'
  const args = codexArgs(),
    opts = clientOptions()
  assert.equal(opts.cwd, '/')
  assert.deepEqual(Object.keys(opts.env).sort(), ['HOME', 'LANG', 'PATH'])
  assert(!args.join(' ').includes(q))
  assert.deepEqual(args.slice(-3, -2), ['--output-schema'])
  for (const flag of [
    '--ephemeral',
    '--ignore-user-config',
    '--no-subagents',
    '--no-read-memories',
    'read-only',
    'forced_login_method="chatgpt"',
    'project_doc_max_bytes=0',
  ])
    assert(args.includes(flag))
  for (const flag of ['shell_tool', 'plugins', 'apps', 'hooks', 'memories', 'in_app_browser'])
    assert.equal(args[args.indexOf(flag) - 1], '--disable')
  assert(!args.includes('--cloud') && !args.includes('resume'))
  assert.equal(args.at(-1), '-')
  assert.equal(promptFor(q).split('\n').at(-1), 'Question: ' + JSON.stringify(q))
  assert(!/FILM-SOURCE|\/Users\/|\.jsonl|\.t3|83167|20261220|primary\.json/.test(promptFor(q)))
  assert(promptFor('Follow Liverpool 10').endsWith('"Follow away 10"'))
  assert(promptFor('Track City number eight.').endsWith('"Track home number eight."'))
  assert.throws(() => promptFor('{"data": "bad"}'))
})

test('only finite, bounded, unambiguous verbs and known shirt numbers reach the viewer', () => {
  assert.deepEqual(readIntent(sample), sample)
  for (const player of ['home-1', 'away-11', 'selected']) assert(readIntent({ ...sample, player }))
  for (const action of ['back', 'forward']) {
    assert(readIntent({ ...sample, action, amount: 30 }))
    assert(!readIntent({ ...sample, action, amount: 30.01 }))
  }
  for (const bad of [
    null,
    [],
    {},
    { ...sample, action: 'kick' },
    { ...sample, action: 'save' },
    { ...sample, match: { goal: 1 } },
    { ...sample, player: 'home-12' },
    { ...sample, player: 'home-01' },
    { ...sample, player: '__proto__' },
    { ...sample, player: [] },
    { ...sample, amount: NaN },
    { ...sample, amount: Infinity },
    { ...sample, amount: -1 },
    { ...sample, amount: 10.01 },
    { ...sample, amount: '3' },
    { ...sample, amount: null },
  ])
    assert.equal(readIntent(bad), null)
})

test('a model failure, prose, tool event or incomplete response cannot request an edit', () => {
  const event = (item) => JSON.stringify({ type: 'item.completed', item })
  const message = event({ type: 'agent_message', text: JSON.stringify(sample) })
  const done = JSON.stringify({ type: 'turn.completed' })
  const valid = message + '\n' + done
  assert.deepEqual(decodeEvents(valid), sample)
  for (const output of [
    message,
    done,
    'plain text',
    event({ type: 'agent_message', text: '{}' }) + '\n' + done,
    event({ type: 'command_execution' }) + '\n' + valid,
    event({ type: 'mcp_tool_call' }) + '\n' + valid,
    valid + '\n{"type":"error"}',
  ])
    assert.throws(() => decodeEvents(output))
})

test('credentials, stale bodies and cross-origin requests cannot enter the staff handler', async (t) => {
  const calls = []
  const { post, base } = await testServer(t, async (q) => {
    calls.push(q)
    return sample
  })
  assert.equal(await (await fetch(base + '/')).text(), 'Viewer')
  assert.deepEqual(await (await fetch(base + '/__staff/status')).json(), { available: true })
  for (const [body, headers, code] of [
    [request, { origin: 'http://localhost:9999' }, 403],
    [request, { origin: 'null' }, 403],
    [request, { 'x-film-staff': 'off' }, 403],
    [request, { 'content-type': 'text/plain' }, 415],
    ['{}', {}, 400],
    ['x'.repeat(1800), {}, 400],
    ['{"question":"why", "prior":"old"}', {}, 400],
    ['{"question":"why", "recording":[1]}', {}, 400],
    ['{"question":"API_KEY=demo"}', {}, 400],
  ])
    assert.equal((await post(body, headers)).status, code)
  assert.deepEqual(calls, [])
  const r = await post()
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await r.json(), sample)
  assert.deepEqual(calls, ['What if he stood wider?'])
})

test('unknown data never gets forwarded and provider errors remain private', async (t) => {
  let i = 0
  const { post } = await testServer(t, async () => {
    if (!i++) return { ...sample, position: [0, 0] }
    throw Error('SENSITIVE_FAILURE')
  })
  assert.equal((await post()).status, 422)
  const bad = await post()
  assert.equal(bad.status, 503)
  assert(!(await bad.text()).includes('SENSITIVE_FAILURE'))
})

test('one request at a time and abort on disconnect, with no deferred mutation', async (t) => {
  const begin = Promise.withResolvers(),
    ended = Promise.withResolvers()
  let count = 0
  const { post } = await testServer(t, async (_q, signal) => {
    if (++count > 1) return sample
    begin.resolve()
    await once(signal, 'abort').finally(() => ended.resolve())
    return sample
  })
  const controller = new AbortController()
  const pending = post(request, {}, { signal: controller.signal }).catch((e) => e.name)
  await begin.promise
  assert.equal((await post()).status, 429)
  controller.abort()
  assert.equal(await pending, 'AbortError')
  await Promise.race([
    ended.promise,
    delay(2000, null, { ref: false }).then(() => assert.fail('No interruption')),
  ])
  assert.deepEqual(await (await post()).json(), sample)
  assert.equal(count, 2)
})

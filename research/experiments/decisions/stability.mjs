// C4 uses the live controller in a disposable archive. No C2 motor patch.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const revision = 'fffb848a24746b03745b3b153a26024e5aefe2d6'
const [out, previous] = process.argv.slice(2)
assert(out && process.argv.length <= 4)
if (out !== '--keeper') mkdirSync(out)
const archive = execFileSync('git', ['archive', revision, 'src', 'package.json',
  'research/contact/drills.ts', 'tests/eleven-keeper.test.ts'], { maxBuffer: 16 * 1024 * 1024 })

function instrument(source, mode) {
  function edit(anchor, text) {
    assert.equal(source.split(anchor).length, 2, anchor)
    source = source.replace(anchor, text)
  }
  const path = mode === 'path' || mode === 'both'
  if (mode === 'clear' || mode === 'both') {
    // The motor keeps recovering. A passive touch or an unspent swing
    // does not signal completion of the requested kick.
    const decide = 'let intent = decide(belief, sight.ownBoot)'
    edit(decide, `
      if (commitment && !commitment.restart && memory.requesting && belief.recovering) {
        globalThis.trace.push({ kind: 'clear', tick: belief.tick, player: belief.self.id,
          start: commitment.origin.tick, action: commitment.kick.action })
        commitment = undefined
      }
      ${decide}`)
  }
  // A plan's origin survives a change of lead. Do not reset it on a recheck.
  edit('if (options.timedRoutes) commitment.chosenAt = tick', `
        if (options.timedRoutes) commitment.chosenAt = tick
        commitment.origin = { ...ball, tick }
        if (!restart) globalThis.trace.push({ kind: 'plan', tick, player: self.id,
          action: kick.action, target: kick.route?.id, deadline: commitment.end })`)
  edit(`if (commitment && (tick >= commitment.end || distance(ball, commitment.from) > .7))
        commitment = undefined`, `if (commitment) {
        const { origin, kick } = commitment
        const travel = distance(ball, commitment.from)
        const error = distance(ball, roll(origin, (tick - origin.tick) / TICK_HZ))
        const expired = tick >= commitment.end
        const reset = expired || (${path ? 'restart ? travel : error' : 'travel'}) > .7
        if (!restart && (expired || travel > .7 || error > .7))
          globalThis.trace.push({ kind: 'check', tick, player: self.id, start: origin.tick,
            action: kick.action, target: kick.route?.id, travel, error, expired, reset })
        if (reset) commitment = undefined
      }`)
  edit('if (replacement?.route?.id === route.id)', `
          globalThis.trace.push({ kind: 'risk', tick, player: self.id, start: commitment.origin.tick,
            shifted: !!shifted, offside: !!offside, before: route.risk, after: revised.route?.risk,
            switched: !!replacement && replacement.route?.id !== route.id })
          if (replacement?.route?.id === route.id)`)
  edit('memory.commitment = commitment', `
      memory.commitment = commitment
      if (commitment && !commitment.restart && (intent.action === 'pass' || intent.action === 'carry'))
        globalThis.trace.push({ kind: 'command', tick: belief.tick, player: belief.self.id,
          start: commitment.origin.tick, action: intent.action, target: commitment.kick.route?.id,
          swing: intent.swing })`)
  return source
}

async function engine(mode) {
  const root = mkdtempSync(join(tmpdir(), 'football-plans-'))
  try {
    execFileSync('tar', ['-xf', '-'], { cwd: root, input: archive })
    if (mode !== 'original') {
      const file = join(root, 'src/small-match/player.ts')
      writeFileSync(file, instrument(readFileSync(file, 'utf8'), mode))
    }
    if (out === '--keeper') return await outlet(root, mode)
    return await import(pathToFileURL(join(root, 'src/eleven/match.ts')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

// Run the pinned outlet assertions separately so one failure never hides
// another orientation. Only the test wrapper changes.
async function outlet(root, mode) {
  const file = join(root, 'tests/eleven-keeper.test.ts')
  const source = readFileSync(file, 'utf8')
  const setup = source.indexOf("test('the keeper steps")
  const start = source.indexOf('    // Allow a settling touch')
  const checks = source.indexOf('    assert(touch)', start)
  const end = source.indexOf('\n  }\n})', start)
  assert(setup > 0 && start > setup && checks > start && end > checks)
  writeFileSync(file, source.slice(0, setup) + `
    export function check(sign, flank) {
      ${source.slice(start, checks)}
      const first = events.find(e => e.player === id && e.kind === 'strike')
      if (first) console.log('after contact', trace.filter(r =>
        r.view.tick > first.decisionTick && r.view.tick <= first.decisionTick + 2).map(r => r.intent.reason))
      const turns = trace.filter((r, i) => !i || trace[i - 1].intent.action !== r.intent.action)
      console.log('keeper', turns.map(r => r.view.tick + '-' + r.intent.action).join(' '),
        events.filter(e => e.player === id && e.kind === 'strike').map(e => e.action + '@' + e.time.toFixed(3)))
      ${source.slice(checks, end)}
      return pass.time
    }`)
  const { check } = await import(pathToFileURL(file))
  for (const sign of [1, -1]) for (const flank of [1, -1]) {
    globalThis.trace = []
    try {
      console.log(mode, sign, flank, 'pass', check(sign, flank))
    } catch (error) {
      if (error.code !== 'ERR_ASSERTION') throw error
      console.log(mode, sign, flank, 'failed', error.message)
    } finally {
      console.log('plans', globalThis.trace.filter(r => r.player === 'home-1' &&
        (r.kind === 'plan' || r.kind === 'clear')).map(r => r.tick + '-' + r.kind + '-' + r.action))
      delete globalThis.trace
    }
  }
}

if (out === '--keeper') {
  for (const mode of ['live', 'path', 'clear', 'both']) await engine(mode)
} else await capture()

async function capture() {
  const original = previous ? undefined : await engine('original')
  const arms = previous ? { clear: await engine('clear'), both: await engine('both') }
    : { live: await engine('live'), path: await engine('path') }
  function opening(api, seed, reverse) {
    const fixture = api.reference(seed)
    if (reverse) fixture.teams.reverse()
    return api.match(fixture, { seconds: 180 })
  }

  for (let seed = 2519401; seed <= 2519412; seed++) {
    for (const reverse of [false, true]) {
      const control = original && opening(original, seed, reverse)
      for (const [mode, api] of Object.entries(arms)) {
        const events = [], trace = []
        globalThis.trace = trace
        for (const sample of opening(api, seed, reverse)) {
          if (mode === 'live') {
            const ref = control.next().value
            assert.deepEqual(sample.events, ref.events)
            if (seed === 2519401) assert.deepEqual(sample.frame, ref.frame)
          }
          events.push(...sample.events)
        }
        delete globalThis.trace
        if (mode === 'live') assert(control.next().done)
        const name = [seed, Number(reverse), mode].join('-')
        if (previous) {
          const prior = mode === 'clear' ? 'live' : 'path'
          const file = join(previous, [seed, Number(reverse), prior].join('-') + '.json')
          const ref = JSON.parse(readFileSync(file))
          assert.deepEqual([ref.revision, ref.seed, ref.reverse, ref.mode], [revision, seed, reverse, prior])
          const first = trace.findIndex(r => r.kind === 'clear')
          assert(first >= 0)
          assert.deepEqual(JSON.parse(JSON.stringify(trace.slice(0, first))), ref.trace.slice(0, first))
          const prefix = list => list.filter(e => e.time < trace[first].tick / 20)
          assert.deepEqual(JSON.parse(JSON.stringify(prefix(events))), prefix(ref.events))
        }
        writeFileSync(join(out, name + '.json'), JSON.stringify({ revision, seed, reverse, mode, events, trace }))
        console.log(name, events.length, trace.length)
      }
    }
  }
}

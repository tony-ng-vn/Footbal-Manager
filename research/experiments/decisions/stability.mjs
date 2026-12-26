// C4.1 uses the live controller in a disposable archive. No C2 motor patch.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const revision = 'fffb848a24746b03745b3b153a26024e5aefe2d6'
const [out] = process.argv.slice(2)
assert(out)
mkdirSync(out)
const archive = execFileSync('git', ['archive', revision, 'src', 'package.json'], { maxBuffer: 16 * 1024 * 1024 })

function instrument(source, path) {
  function edit(anchor, text) {
    assert.equal(source.split(anchor).length, 2, anchor)
    source = source.replace(anchor, text)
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
      writeFileSync(file, instrument(readFileSync(file, 'utf8'), mode === 'path'))
    }
    return await import(pathToFileURL(join(root, 'src/eleven/match.ts')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const original = await engine('original')
const arms = { live: await engine('live'), path: await engine('path') }
function opening(api, seed, reverse) {
  const fixture = api.reference(seed)
  if (reverse) fixture.teams.reverse()
  return api.match(fixture, { seconds: 180 })
}

for (let seed = 2519401; seed <= 2519412; seed++) {
  for (const reverse of [false, true]) {
    const control = opening(original, seed, reverse)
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
      writeFileSync(join(out, name + '.json'), JSON.stringify({ revision, seed, reverse, mode, events, trace }))
      console.log(name, events.length, trace.length)
    }
  }
}

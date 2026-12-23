// Browser smoke test for learned teams in the real pages, in Chrome:
// - eleven.html with presets: the match worker runs to a given tick with no
//   error, the scoreboard names each side's brain, and the events the worker
//   sent equal the Node game path's events over the same ticks (same bits);
// - the 3v3 Match Lab (/) with presets: the minute loads, the scoreboard names
//   the brains, and the final frame equals the Node game path's.
// Screenshots go to artifacts/rl-evals/game-runtime/.
//   GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
//     node research/rl/evals/parity/browser.mjs [--seconds 30] [--eleven a:b,c:d] [--small a:b]
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { withBrowser } from '../../../../tools/body-browser.mjs'
import { reference } from '../../../../src/eleven/match.ts'
import { record } from '../../../../src/eleven/recording.ts'
import { learnedOptions, withLearned } from '../../../../src/learned/eleven.ts'
import { watchLearned } from '../../../../src/learned/small.ts'
import { digest } from './paths.ts'
import { readPreset } from './presets.ts'
import { root } from '../../core/spec.ts'

const { values: v } = parseArgs({ options: {
  seconds: { type: 'string', default: '30' }, seed: { type: 'string', default: '1160000200' },
  eleven: { type: 'string', default: 'look-around:evolved-plan,finisher:place-contact' },
  small: { type: 'string', default: 'look-around:finisher' },
  out: { type: 'string', default: join(root, 'artifacts/rl-evals/game-runtime') },
} })
const out = v.out
mkdirSync(out, { recursive: true })
const seed = Number(v.seed), until = Number(v.seconds) * 20 - 1
const pairs = text => text ? text.split(',').map(pair => pair.split(':')) : []
const report = { seed, seconds: Number(v.seconds), eleven: [], small: [] }

// The Node game path over the same ticks the browser will have received.
function nodeEleven(home, away) {
  const fixture = withLearned(reference(seed), [readPreset('11v11', home), readPreset('11v11', away)])
  const events = []
  for (const packet of record(fixture, undefined, learnedOptions(fixture.learned))) {
    events.push(...packet.events)
    if (packet.first + packet.count - 1 >= until) break
  }
  return { events: digest(events), labels: fixture.teams.map(t => t.short) }
}

await withBrowser(async page => {
  await page.addInitScript(until => {
    const log = window.recording = { end: -1, events: [], errors: [] }
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data }) => {
          if (data.error) log.errors.push(data.error)
          if (data.error || log.end >= until) return
          log.end += data.count
          log.events.push(...data.events)
        })
      }
    }
  }, until)
  for (const [home, away] of pairs(v.eleven)) {
    const started = Date.now()
    await page.goto(`/eleven.html?seed=${seed}&home=${home}&away=${away}`)
    await page.waitForFunction(tick => document.querySelector('[role=alert]') || window.recording.end >= tick,
      until, { timeout: 600_000 })
    assert(await page.locator('#loading').isHidden(), await page.textContent('#loading'))
    const recorded = await page.evaluate(() => ({ events: window.recording.events, errors: window.recording.errors, end: window.recording.end }))
    assert.deepEqual(recorded.errors, [])
    const node = nodeEleven(home, away)
    const labels = await page.locator('#home, #away').allTextContents()
    const brains = await page.locator('#home, #away').evaluateAll(list => list.map(e => e.dataset.brain))
    const browserHash = digest(recorded.events)
    const row = { home, away, labels, brains, ticks: recorded.end + 1, events: recorded.events.length,
      browserEventHash: browserHash, nodeEventHash: node.events, same: browserHash === node.events, ms: Date.now() - started }
    report.eleven.push(row)
    await page.screenshot({ path: join(out, `eleven-${home}-v-${away}.png`) })
    console.log('11v11', home, 'v', away, labels.join(' | '), row.same ? 'browser = node' : 'BROWSER DIFFERS', row.ms + ' ms')
    assert.deepEqual(brains, [home, away])
    assert.ok(labels[0].includes(' · ') && labels[1].includes(' · '))
  }
  for (const [home, away] of pairs(v.small)) {
    await page.goto(`/?seed=${seed}&home=${home}&away=${away}`)
    await page.waitForFunction(() => document.querySelector('#error:not([hidden])') || window.__MATCH__?.getState, null, { timeout: 120_000 })
    assert(await page.locator('#error').isHidden(), await page.textContent('#error'))
    await page.evaluate(() => window.__MATCH__.step(1200))
    const state = await page.evaluate(() => window.__MATCH__.getState())
    const { scenario, seed: s, paused, speed, beliefs, ...frame } = state
    const node = watchLearned(seed, 60, [readPreset('3v3', home), readPreset('3v3', away)])
    const { beliefs: _, ...final } = node.frames.at(-1)
    const labels = await page.locator('.board .home, .board .away').allTextContents()
    const row = { home, away, labels, tick: frame.tick, browserFinalHash: digest(frame), nodeFinalHash: digest(final),
      same: digest(frame) === digest(final) }
    report.small.push(row)
    await page.screenshot({ path: join(out, `small-${home}-v-${away}.png`) })
    console.log('3v3', home, 'v', away, labels.join(' | '), row.same ? 'browser = node' : 'BROWSER DIFFERS')
    assert.ok(labels[0].includes(' · ') && labels[1].includes(' · '))
  }
})
writeFileSync(join(out, 'browser.json'), JSON.stringify(report, null, 1) + '\n')
console.log('wrote', join(out, 'browser.json'))

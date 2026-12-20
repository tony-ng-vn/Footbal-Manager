// Exercise the bundled build against Node without a dev server or a video capture.
// These seeds previously diverged in score, event speed or a post-impact position.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import { watch } from '../src/small-match/index.ts'

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [42, 77, 79]
assert.ok(seeds.every(s => Number.isSafeInteger(s) && s >= 0 && s <= 0xffffffff))
const result = await build({ configFile: false, logLevel: 'error', build: {
  write: false, lib: { entry: 'src/small-match/index.ts', name: 'Match', formats: ['iife'] }
} })
const bundle = (result[0] ?? result).output.find(file => file.type === 'chunk')
const browser = await chromium.launch({ executablePath: process.env.GAME_CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: bundle.code })
  for (const seed of seeds) {
    const expected = watch(seed)
    assert.equal(expected.frames.length, 1201)
    assert.ok(expected.events.some(event => event.kind === 'strike'))
    const actual = await page.evaluate(seed => JSON.stringify(Match.watch(seed)), seed)
    assert.equal(hash('sha256', actual), hash('sha256', JSON.stringify(expected)), 'Different replay on seed ' + seed)
  }
  console.log('Node', process.version, 'matched Chromium', browser.version(), 'on', seeds.length, 'full match replays.')
} finally {
  await browser.close()
}

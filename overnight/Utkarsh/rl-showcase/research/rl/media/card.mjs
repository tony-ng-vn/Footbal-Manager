#!/usr/bin/env node
// results.json -> result card PNG. With no --format, writes both the
// 1080x1350 feed card and the 1920x1080 slide.
//
//   node research/rl/media/card.mjs --results results.json --out card.png
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { format, readJson, plainErrors } from './lib/io.mjs'
import { closeBrowser, renderStill } from './lib/stage.mjs'
import { cardSpec, verdictCheck } from './lib/specs.mjs'

plainErrors()

const { values: v } = parseArgs({ options: {
  results: { type: 'string' }, out: { type: 'string' }, format: { type: 'string' }, sample: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} })
if (v.help || !v.results || !v.out) {
  console.log(`Usage: card.mjs --results results.json --out FILE.png [--format 4x5|16x9|9x16|1x1|WxH] [--sample]
  Without --format: FILE-4x5.png (1080x1350) and FILE-16x9.png (1920x1080).`)
  process.exit(v.help ? 0 : 1)
}
const results = readJson(v.results)
const doubt = verdictCheck(results)
if (doubt) console.error('Check the result: ' + doubt)
const out = resolve(v.out)
try {
  for (const name of v.format ? [v.format] : ['4x5', '16x9']) {
    const spec = cardSpec(results, { ...format(name), sample: v.sample })
    const file = v.format ? out : out.replace(/\.png$/, '') + '-' + name + '.png'
    const shot = await renderStill(spec, file, 0)
    console.log(JSON.stringify({ out: shot.out, width: spec.width, height: spec.height, ...shot.info }))
  }
} finally {
  await closeBrowser()
}

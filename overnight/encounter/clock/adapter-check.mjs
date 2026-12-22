import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
const lab=pathToFileURL(resolve('research/phase1/encounter-clock')+'/')
const {reproduce}=await import(new URL('archive.mjs',lab))
const {duel}=await import(new URL('adapter.mjs',lab))
const actual=reproduce(process.argv[2],duel)
const pinned=JSON.parse(readFileSync(new URL('round0b.json',import.meta.url)))
assert.deepEqual(actual,pinned)
console.log('Original observer via clock adapter. All', actual.checked,'hashes, summaries, contacts, stops and outcomes match.')
console.log('Draws',actual.draws,'private only',actual.wins.map(x=>x.key),'fixed only',actual.losses.length,
  'both', actual.both, 'neither',actual.neither)

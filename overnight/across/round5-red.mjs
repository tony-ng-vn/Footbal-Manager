import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {variants}=await import(new URL('policy.mjs',root))
assert.deepEqual(Object.keys(variants('centred')),['ready','meet','reserve','centred'])

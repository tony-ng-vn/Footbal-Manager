// Expose a name only in memory. The archived generators stay byte-for-byte unchanged.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const pin=JSON.parse(readFileSync(process.env.P+'/encounter/freeze.json')).files
registerHooks({load(url,context,next){
 const r=next(url,context)
 if(!/\/research\/phase1\/(timing|encounter)\/starts\.mjs$/.test(url))return r
 const s=r.source.toString()
 const path=url.slice(url.lastIndexOf('research/phase1'))
 assert.equal(createHash('sha256').update(s).digest('hex'),pin[path])
 assert.equal(s.split('\nfunction draw(').length,2)
 return {...r,source:s.replace('\nfunction draw(','\nexport function draw(')}
}})

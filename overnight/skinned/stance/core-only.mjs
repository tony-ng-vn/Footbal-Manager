// A dependency guard for the three-file patch. No additional study source may be loaded.
import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const base = pathToFileURL(resolve('research/phase1/stance')+'/').href
const seen = new Set()
registerHooks({
  load(url,context,pass) {
    if (url.startsWith(base)) {
      const file = url.slice(base.length)
      assert.ok(['stride.mjs','core.test.mjs'].includes(file),'Unexpected study module '+file)
      seen.add(file)
    }
    return pass(url,context)
  }
})
process.once('beforeExit',()=>{
  console.log('Loaded study modules',Array.from(seen).sort())
  assert.deepEqual([...seen].sort(),['core.test.mjs','stride.mjs'])
})

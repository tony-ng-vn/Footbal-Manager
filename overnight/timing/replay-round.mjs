// Restore a development policy in memory. Do not modify the checkout or open held-out starts.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const id = process.argv[2]
assert.ok(['1','2','3','4'].includes(id))
const saved = name => new URL('round'+id+'/'+name,import.meta.url)
const code = pathToFileURL(process.cwd()+'/research/phase1/timing/')
const source = readFileSync(saved('policy.mjs'),'utf8')
registerHooks({ load(url,ctx,next) {
  if (url === new URL('policy.mjs',code).href) return {format:'module',source,shortCircuit:true}
  return next(url,ctx)
}})
const {evaluate} = await import(new URL('study.mjs',code))
const {readGroup} = await import(new URL('gate.mjs',code))
for (const group of ['dev','stress','controls']) {
  const a = evaluate(group)
  const b = readGroup(process.env.O+'/round'+id,group)
  assert.equal(JSON.stringify(a.summary),JSON.stringify(b.summary))
  assert.equal(JSON.stringify(a.rows),JSON.stringify(b.rows))
  console.log('round',id,group,a.rows.length,'rows and summaries exact',a.summary.digest)
}

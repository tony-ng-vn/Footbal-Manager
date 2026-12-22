import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { race }=await import(pathToFileURL(process.cwd()+'/research/intelligence/experiment-003/space/space.ts').href)
for (const source of ['before','after']) {
  const file=new URL('callers-'+source+'.jsonl', import.meta.url)
  for (const row of readFileSync(file,'utf8').trim().split('\n').map(JSON.parse)) {
    if(row.caller!=='space') continue
    const query=race(row.seen)
    if (source===process.argv[2]) assert.deepEqual(JSON.parse(JSON.stringify(query)),row.query)
    console.log(JSON.stringify({seed:row.seed,source,query}))
  }
}

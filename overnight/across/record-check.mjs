import {proof,source,capture,dir} from './record.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {panel} = await source('starts')
const {execute,measure} = await source('trial')
const {variants}=await source('policy')
const labels=['reference','atMark','wide','cross','angle0speed3.2','inside','alongsideOther','angle0speed9','angle90speed12']
const rows=gunzipSync(readFileSync(dir+'/round10-axis.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x))
let steps=0,rejected=0,hits=0
for(const row of rows)if(labels.includes(row.key)){
 const input={...panel('axes')[row.key],side:row.side}
 const records=execute(input,variants('selected'))
 const results=measure(records)
 assert.equal(JSON.stringify(results),JSON.stringify(row.results))
 for(const [arm,rec] of Object.entries(records)){
  const p=proof(rec,results[arm])
  steps+=p.steps;rejected+=p.rejected.length;hits+=p.events.length
  const c=capture(row.key,input,arm,rec,results[arm],p)
  assert.equal(c.frames.length,241)
  assert.ok(c.frames.every(f=>f.poses[0].boots.every(b=>b.plant===null || c.players[0].anchors[b.plant])))
 }
}
console.log('Development recording checks',steps,'physical steps',hits,'impulses',rejected,'separating splits')

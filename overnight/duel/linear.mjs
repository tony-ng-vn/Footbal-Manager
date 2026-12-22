import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const clips=gunzipSync(readFileSync(process.env.E+'/replay/held-out.jsonl.gz')).toString().trim().split('\n').map(JSON.parse)
const rows=[]
for(const c of clips.filter(c=>/^9868503-Right-(active|stride|solo|aloneB|opposite)$/.test(c.name))){
 assert.ok(!c.stop&&!c.invalid&&c.duration===c.credibleUntil&&c.measure.clean)
 for (const h of c.hits) {
 const [a,b]=c.frames.slice(h.k,h.k+2).map(f=>f.ball.position)
 const error=Math.hypot(...['x','y','z'].map(s=>a[s]+h.fraction*(b[s]-a[s])-h.incident.position[s]))
 rows.push({clip:c.name,t:h.time,foot:h.player+' '+h.side+' '+h.part,linearErrorMm:error*1000})
 }
}
console.log(JSON.stringify(rows,null,2))
assert.ok(rows.length===6 && rows.every(r=>r.linearErrorMm<.001),'An unsplit 120 Hz chord does not reach the recorded impact.')

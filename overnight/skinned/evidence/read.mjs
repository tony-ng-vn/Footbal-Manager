import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const t=JSON.parse(gunzipSync(readFileSync(process.env.F+'/traces.json.gz')))
console.log(t.mode,t.dt,t.ballRadius,t.bootRadius)
const {frames,cases}=t.sides.Right
console.log(frames[91],JSON.stringify(frames[91].boots))
console.log(cases.reference.hits[0],cases.reference.metrics)
for(const [side,run] of Object.entries(t.sides)) {
for (const [name,c] of Object.entries(run.cases)) console.log(side,name,c.hits.map(h=>[h.k,h.fraction,h.side,h.part]),c.metrics.reasons,c.metrics.gapMm,c.balls[240].position)
console.log(run.frames.flatMap((f,i)=> i>0&&f.phase<run.frames[i-1].phase ? [[i,f.phase,run.frames[i-1].phase]] : []))
}

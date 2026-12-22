import {readFileSync} from 'node:fs'
const [file]=process.argv.slice(2)
const data=JSON.parse(readFileSync(file,'utf8'))
const nice=n=>n===null?'na':Math.round(n*1000)/1000
for(const row of data.rows)for(const r of row.responses){
 for(const name of ['early','confirmed','pass']){
  const p=r[name]; if(!p)continue
  const lane=p.lane, star=p.cueClosing||p.cueScreening||r.required||p.status==='request only'||p.closing
  if(!star&&!(lane&&name==='confirmed'))continue
  console.log([row.key,r.id,r.rank,r.tick,name,p.start,p.incoming.action+'>'+p.request.action,p.status,p.end-p.start,
  p.revision,p.pairedRequest,p.body,p.closing?'moved':'-',nice(p.closed.held),nice(p.closed.omitted),
  lane?[p.outlet.id,nice(p.outlet.distance),nice(lane.distance),nice(lane.held),nice(lane.stopped),nice(lane.fixed),nice(lane.omitted)].join('/'):'-',
  p.facingThreat?'facing':'-',p.travellingToward?'toward':'-',p.request.reason].join(' '))
 }
}

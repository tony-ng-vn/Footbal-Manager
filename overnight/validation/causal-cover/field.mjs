import {readFileSync} from 'node:fs'
const r=JSON.parse(readFileSync(process.argv[2]))
for(const row of r.rows)for(const x of row.responses)for(const phase of ['early','confirmed','pass']){
 const v=x[phase]
 if(!v||!(v.cueClosing||v.cueScreening||x.required&&phase==='confirmed'||phase==='early'&&v.closing&&v.issued||phase==='confirmed'&&v.status==='request only'))continue
 console.log([row.key,x.id,phase,v.status,x.tick,v.start],{winner:x.winner,runnerTouch:x.runnerTouch,
 change:x.change&&[x.change.time,x.change.kind,x.change.action],pass:x.strike?.time,stop:x.stop?.time,
 old:v.incoming.action,request:v.request.action,masked:v.maskedRequest.action,
 rival:v.rivalTest,initial:v.initial,final:v.closed,entry:v.entries,body:v.body,priorBody:v.priorBody,
 heldAngle:v.heading, reason:v.request.reason})
}

import {pathToFileURL} from 'node:url'
const {readArchive,record}=await import(pathToFileURL(process.cwd()+'/'+process.env.L+'/observe.mjs'))
const t=await record(2201,'base',34,34,readArchive(process.env.O+'/original.json.gz'))
console.log(JSON.stringify(t.audit))
for(const h of t.hits.filter(h=>h.k<1320)){
 const e=h.event,cmd=t.frames[e.decisionTick].intents[h.index]
 console.log(e.time,e.player,e.action,e.kind,h.k,h.fraction,cmd.swing,cmd.chosenAt,cmd.reason)
}

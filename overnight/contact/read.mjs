import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
const {records}=JSON.parse(gunzipSync(readFileSync(process.argv[2])))
for(const x of records)if(x.stop||x.id.includes('9867857')||x.id.startsWith('near')){
 console.log(x.id,x.stop?.reason)
 for(const e of x.events)if(e.contacts.length>1||e.fault||e.contacts[0].name!=='pitch'){
  console.log('t',e.time,'v',e.incident.velocity,'w',e.incident.spin,'fault',e.fault)
  for(const c of e.contacts){
    console.log(c.name,'nz',c.normal.z,c.velocity,'free',c.freeRate,'drive',c.prescribed,'reset',c.reset)
    for(const p of [c.compression,c.release,c.support,c.bearing])if(p)console.log(...['load','grip','budget','normalWork','frictionWork','before','after','slipAfter'].map(k=>+(p[k]??0).toFixed(7)))
  }
 }
}

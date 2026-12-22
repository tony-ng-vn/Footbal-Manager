// Local measurement, same decoded inputs per variant, observer disabled.
// No rendering/application loop. New object copies are outside every timer.
import {tap,lab,grid,challenges} from './cases.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const {O,C,ARM}=process.env
const raw=JSON.parse(gunzipSync(readFileSync(C+'/caller/paths/stock-reference.json.gz'))).archive
const {decode}=await import('./cases.mjs')
const probes=raw.map(decode)
const pressure=grid('pressure').map(q=>q.args)
const loose=[challenges().passiveLoose]
const used={}
function run(inputs){
 let trials=0,guard=0,hits=0
 const start=process.hrtime.bigint()
 for(const args of inputs){
   trials++
   try {hits+=tap.plain(...args).contacts.length}
   catch(e){if(!e.message.includes('did not converge'))throw e;guard++}
 }
 const wall=Number(process.hrtime.bigint()-start)
 return {trials,guard,hits,microPerStep:wall/1000/inputs.length}
}
for(const [name,args,times] of [['natural',probes,4],['loose',loose,300],['pinches',pressure,1]]){
 const build=()=>Array.from({length:times},()=>structuredClone(args)).flat()
 run(build())
 const rr=Array.from({length:5},()=>run(build()))
 const median=rr.map(a=>a.microPerStep).sort((a,b)=>a-b)[2]
 used[name]={input:lab.sha(args),median,rr}
 console.log(ARM,name,median,rr[0].hits,rr[0].guard)
}
writeFileSync(O+'/cost-'+ARM+'.json',JSON.stringify(used,null,2))

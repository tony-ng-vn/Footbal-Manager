import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record,refs}=await import(new URL('observe.mjs',root))
const {adjacent}=await import(new URL('selection.mjs',root))
const {evaluate}=await import(new URL('probe.mjs',root))
const {symmetry}=await import(new URL('symmetry.mjs',root))
const archive=readArchive(process.env.O+'/original.json.gz'), checks=[]
for (const {seed} of refs) {
 const t=await record(seed,'base',34,34,archive)
 const {queries}=adjacent(t), rows=evaluate(t,queries)
 for (const mode of ['permute','mirror','rotate']) {
   const result=symmetry(t,queries,rows,mode)
   console.log(seed,mode,result.entries,result.occupied,result.maxTime,result.maxVelocity,result.maxGap)
   checks.push(result)
 }
}
writeFileSync(process.env.O+'/trial7.json',JSON.stringify(checks,null,2)+'\n',{flag:'wx'})

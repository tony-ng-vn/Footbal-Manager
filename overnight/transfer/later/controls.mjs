import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const d=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {priorStops}=await import(new URL('challenge.mjs',d))
const a=await priorStops()
for (const r of a.answers) console.log(r.kind,r.passer,r.stock,r.marker?.player,r.marker?.ms,r.marker?.outcome)
writeFileSync(process.env.D+'/results/controls.json',JSON.stringify(a,null,2)+'\n',{flag:'wx'})

import { writeFileSync } from 'node:fs'
const root=process.cwd()+'/'+process.env.M
const {examples}=await import(root+'/cases.mjs')
const {collect}=await import(root+'/pack.mjs')
const data=[]
for (const c of examples) {
  const {play,evidence}=await collect(c)
  console.log(play.name,play.start,play.end,play.first,JSON.stringify(play).length)
  console.log(JSON.stringify(evidence.checks))
  data.push(play)
}
writeFileSync(process.env.O+'/working.tmp',JSON.stringify(data))

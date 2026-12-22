import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {readArchive,record}=await import(new URL('observe.mjs',root))
const {pictures}=await import(new URL('picture.mjs',root))
const t=await record(2201,'base',20,20,readArchive(process.env.O+'/original.json.gz'))
const rows=await pictures(t,t.hits.filter(h=>h.event.time<=11))
for (const r of rows) console.log(r.player,r.time,r.unassisted.marker.gap,r.unassisted.skin.nearest.physical,r.noAdapter.nearest.physical,r.noEvents.nearest.physical,r.stock.nearest.physical,r.stock.nearest.side,r.rootDifference)
writeFileSync(process.env.O+'/trial9.json',JSON.stringify(rows,null,2)+'\n',{flag:'wx'})

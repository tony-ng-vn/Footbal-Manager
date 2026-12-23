import {lines,from,save} from './lib.mjs'
import {play,lanes} from './compare.mjs'
const {run}=await from('timing/trial')
const rows=lines('timing/frozen/broad')
const out=[]
for(const row of rows){
 for(const [arm,actors] of Object.entries(lanes('solo',{start:row.input}))){
  const old=row[arm]
  if(!old.extra.length)continue
  const {r,m}=play(row.input,actors,true)
  if(r.hits.length===old.extra.length+1)continue
  const actual=run(row.input,arm)
  console.log(row.key,row.side,arm,'base',old.extra.length+1,'unvetted',actual.trial.hits.length,'encounter',r.hits.length,r.stop?.reason,r.stop?.time,m.invalid?.reason,m.invalid?.time)
  out.push({id:[row.key,row.side,arm],old:[old.first,...old.extra],raw:actual.trial.hits,clock:r.hits,stop:r.stop,invalid:m.invalid})
 }
}
save(process.argv[2],out)

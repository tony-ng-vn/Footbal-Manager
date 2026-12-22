import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const C=process.env.C
const read=f=>JSON.parse(readFileSync(C+'/'+f+'.json'))
const out=[], selected=[]
for(const mode of ['compact','advanced']){
 const games=read(mode),free=read(mode+'-free')
 for(const game of free){
  if (!game.details)continue
  for(const x of game.details){
   const e=x.alternative.entry
   const finite=e.loss+3<=60
   const discrepancy=finite&&!x.alternative.stop&&e.entered===null&&x.last/20<e.loss+3
   if(discrepancy)out.push({key:game.key,runner:x.id,arm:x.arm,status:e.status,last:x.last/20,required:e.loss+3})
   if(game.key==='compact/9858203/-1'&&x.arm==='hold'){
    const r=games.rows.find(row=>row.key===game.key)
    const i=r.responses.find(p=>p.id===x.id&&p.confirmed?.start===x.tick)
    selected.push({key:game.key,old:r.old.responses.find(p=>p.loss===i.loss),stop:i.reason,end:i.end,
     action:i.confirmed.request,prior:i.confirmed.incoming,issued:i.confirmed.pairedRequest,active:i.confirmed.activeRequest,post:i.confirmed.status,
     cut:i.change,first:x.first,actual:x.actual,held:x.alternative})
   }
  }
 }
}
console.log(JSON.stringify({out,selected},null,2))
assert.equal(out.length,0,'Free branches must include proof of follow-up through the original horizon')

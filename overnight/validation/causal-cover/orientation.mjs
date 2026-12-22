const {K}=process.env
const {record,reference}=await import(K+'/game.ts')
const {opportunities}=await import(K+'/opportunity.ts')
const {checkpoints}=await import(K+'/motor.ts')
const {prefixes}=await import(K+'/free.ts')
const {probe}=await import(K+'/response.ts')
const out=[]
for(const [seed,id,tick] of [[2204,'home-4',298],[2205,'home-6',743]]){
 const tape=record(reference(seed),tick+12)
 const o=opportunities(tape).find(c=>c.old.tick===tick&&c.id===id)
 const ticks=new Set([o.cue])
 const v=probe(tape,o,'confirmed',o.cue,o.end,checkpoints(tape,ticks).get(o.cue),prefixes(tape,ticks).get(o.cue))
 out.push({seed,id,tick,status:v.status,peak:v.peak,firstRequest:v.pairedRequest,trace:v.requestTrace,
   omittedGap:v.closed.omitted,priorBody:v.priorBody})
}
console.log(JSON.stringify(out,null,2))

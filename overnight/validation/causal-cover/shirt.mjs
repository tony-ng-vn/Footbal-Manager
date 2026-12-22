import assert from 'node:assert/strict'
const {K}=process.env
const {reference,record,read,contrast,movement}=await import(K+'/game.ts')
const {controls,checkpoints,downstream}=await import(K+'/motor.ts')
const {gap}=await import(process.env.P+'/motion.ts')
const out=[]
for (const [seed,id,rival,t] of [[2205,'away-11','home-7',888],[2201,'home-6','away-7',482]]){
 const tape=record(reference(seed),t+10)
 const j=tape.frames[t].players.findIndex(p=>p.id===id)
 const plain=read(tape,j,t+2)
 const shirt=read(tape,j,t+2,{tick:t,hide:rival,affiliation:true})
 const expected=structuredClone(plain.beliefs[t]), who=expected.others.find(p=>p.id===rival)
 assert.equal(who.age,0)
 assert.notEqual(who.team,expected.self.team)
 who.team=expected.self.team
 assert.deepEqual(expected,shirt.beliefs[t])
 const path=downstream(tape,j,t,t+10,checkpoints(tape,new Set([t])).get(t),
   controls(plain.intents[t-1],shirt.intents,t+2))
 const end=path.at(-1), ball=tape.frames[t+10].ball
 const commands=shirt.intents.slice(t).map((p,i)=>({actual:plain.intents[t+i],asTeammate:p,
    ...movement(plain.intents[t+i],p)}))
 out.push({seed,id,t,rival,commands,separation:gap(end.actual,end.arms.omitted),firstBody:path.find(p=>gap(p.actual,p.arms.omitted)>=.02)?.tick??null,
  difference:gap(end.arms.omitted,ball)-gap(end.actual,ball),affected:end.affected})
}
console.log(JSON.stringify(out,null,2))

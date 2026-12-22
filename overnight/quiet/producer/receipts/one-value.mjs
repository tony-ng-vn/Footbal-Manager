// Inserted into the already verified recorder before the match. Test inputs only.
const [k,r,v]=mode.slice(0,3).split('').map(Number)
const orig=structuredClone(c)
assert(/^[01]{3}[WLPDSZ]$/.test(mode))
const knobs=['width','line','press','direct','support']
for(let j=0;j<2;j++){
 const choose=bit=>orig.teams[j^bit].plan
 const d=c.teams[j].plan
 for(const field of knobs)d[field]=choose(v)[field]
 for(const [i,x] of d.roles.entries()){
  const p=choose(r).roles[i],q=choose(k).roles[i]
  assert(x.number===p.number&&x.number===q.number)
  assert.equal(x.duty==='keeper',p.duty==='keeper')
  x.home=[...q.home]
  x.duty=p.duty
  x.name=mode.endsWith('n')?'Unused '+j+' '+i:p.name
  x.attack=[...p.attack];x.defend=[...p.defend]
 }
 assert.deepEqual(c.teams[j].roster,orig.teams[j].roster)
 const stripped={...d};delete stripped.roles
 assert.deepEqual(Object.keys(stripped),knobs)
 assert.deepEqual(stripped,Object.fromEntries(knobs.map(u=>[u,choose(v)[u]])))
 assert.deepEqual(d.roles.map(s=>s.home),choose(k).roles.map(s=>s.home))
 const matchRole=({number,duty,attack,defend})=>[number,duty,attack,defend]
 assert.deepEqual(d.roles.map(matchRole),choose(r).roles.map(matchRole))
}
if(mode==='000')assert.deepEqual(c,orig)
if(mode==='111'){
 const x=structuredClone(orig)
 ;[x.teams[0].plan,x.teams[1].plan]=[x.teams[1].plan,x.teams[0].plan]
 assert.deepEqual(c,x)
}

// A nonzero suffix exchanges the given plan value on both teams, relative
// to the frozen K/R/V inputs constructed and checked above. Z is inert.
const fields={W:'width',L:'line',P:'press',D:'direct',S:'support'}
const field=fields[mode[3]], beforeField=structuredClone(c)
if(field){
 const [a,b]=c.teams.map(t=>t.plan)
 assert.notEqual(a[field],b[field])
 ;[a[field],b[field]]=[b[field],a[field]]
 const revert=structuredClone(c)
 for(const [i,t] of revert.teams.entries()){
  assert.equal(t.plan[field],beforeField.teams[i^1].plan[field])
  t.plan[field]=beforeField.teams[i].plan[field]
 }
 assert.deepEqual(revert,beforeField)
}else{
 assert.equal(mode[3],'Z')
 assert.deepEqual(c,beforeField)
}
const initial=JSON.stringify(c)
writeFileSync("fixture.json",initial,{flag:"wx"})
import {formation} from './src/eleven/formation.ts'
const starts=[]
function inspectStart(frame) {
 if(frame.tick!==0 && frame.tick!==54000)return
 const projected=orig.teams.map((t,i)=>({roles:orig.teams[i^k].plan.roles,starter:t.starter}))
 const expected=formation(seed,orig.pitch,projected,frame.tick?-1:1,frame.tick?1-orig.opening:orig.opening,frame.tick,frame.score)
 const coords=p=>[p.id,p.team,p.number,p.x,p.y,p.vx,p.vy,p.facing,p.keeper]
 assert.deepEqual(frame.players.map(coords),expected.players.map(coords))
 starts.push(frame.players.map(coords))
}

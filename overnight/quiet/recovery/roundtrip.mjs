// Reproduce the serialization boundary with the two real kickoff formations only.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formation } from './src/eleven/formation.ts'
const input=process.env.QUIET_INPUT
const f=JSON.parse(readFileSync(input+'/fixture.json'))
const expected=JSON.parse(readFileSync(input+'/passed.json')).start
assert.equal(f.seed,9898107)
const teams=f.teams.map(t=>({roles:t.plan.roles,starter:t.starter}))
const starts=[0,54000].map(tick=>formation(f.seed,f.pitch,teams,tick?-1:1,tick?1-f.opening:f.opening,tick,[0,0])
 .players.map(p=>[p.id,p.team,p.number,p.x,p.y,p.vx,p.vy,p.facing,p.keeper]))
const serialize=x=>JSON.parse(JSON.stringify(x))
const rejected=(x,y)=>assert.throws(()=>assert.deepEqual(x,y),{code:'ERR_ASSERTION'})
rejected(-0,serialize(-0))
rejected(starts,expected)
const differences=[]
for(const [i,side] of starts.entries())for(const [j,row] of side.entries())for(const [k,n] of row.entries()){
 const want=expected[i][j][k]
 if(Object.is(n,want))continue
 assert.ok(Object.is(n,-0)&&Object.is(want,0))
 differences.push({tick:i*54000,id:row[0],column:k,raw:'-0',saved:'0'})
}
assert.deepEqual(differences.map(x=>[x.id,x.column]),[['away-9',4],['home-9',4]])
assert.deepEqual(serialize(starts),expected)
assert.equal(JSON.stringify(starts),JSON.stringify(expected))
for(const epsilon of [Number.EPSILON,Number.MIN_VALUE]){
 const altered=structuredClone(starts)
 altered[0].find(p=>p[0]==='away-9')[4]=epsilon
 assert.ok(serialize(epsilon)>0)
 rejected(serialize(altered),expected)
}
console.log(JSON.stringify({seed:f.seed,rawStrictRejected:true,serializedExact:true,differences,
 epsilonRejected:Number.EPSILON,smallestPositiveRejected:Number.MIN_VALUE,simulation:false}))

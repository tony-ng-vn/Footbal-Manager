// Pure observation. Use the same fixture and variants as the matching arrival pass.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const {match,reference}=await import(pathToFileURL(process.cwd()+'/src/eleven/match.ts'))
const {seed,arm,frames,digest}=JSON.parse(readFileSync(0,'utf8'))
const set=new Set(frames)
const out={},events=[]
const fixture=reference(seed), [a,b]=fixture.teams
if(arm==='flip')fixture.homeDirection=-1
else if(arm==='swap')[a.plan,b.plan]=[b.plan,a.plan]
else assert.equal(arm,'base')
for(const s of match(fixture,{seconds:300})) {
  events.push(...s.events)
  const f=s.frame
  if(!set.has(f.tick))continue
  assert.equal(f.players.length,22)
  assert.ok(!out[f.tick]&&!f.restart)
  out[f.tick]=[f.ball.x,f.ball.y,Object.fromEntries(f.players.map(p=>[p.id,[p.x,p.y]]))]
}
assert.equal(Object.keys(out).length,set.size)
const h=createHash('sha256').update(JSON.stringify(events)).digest('hex')
assert.equal(h,digest)
console.log(JSON.stringify({out,digest:h}))

import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const {match,reference}=await import(pathToFileURL(process.cwd()+'/src/eleven/match.ts'))
const {seed,seconds,events,reads,arm='base'}=JSON.parse(readFileSync(0,'utf8'))
const byTick=new Map(),actual=[]
let crossed=0
for(const r of reads) {
  r.clock=20
  r.b=[];r.p=[]
  const t=Math.floor(r.when*20)
  for(let shift=0;shift<=15;shift++){
    const k=t-shift
    if(!byTick.has(k))byTick.set(k,[])
    byTick.get(k).push([r,shift])
  }
}
const fixture=reference(seed)
const [a,b]=fixture.teams
if(arm==='flip')fixture.homeDirection=-1
else if(arm==='swap')[a.plan,b.plan]=[b.plan,a.plan]
else assert.equal(arm,'base')
for(const sample of match(fixture,{seconds})){
  actual.push(...sample.events)
  const f=sample.frame
  for(const [r,j] of byTick.get(f.tick)??[]) {
    const p=f.players.find(a=>a.id===r.actor)
    assert.ok(p && f.tick===Math.floor(r.when*20)-j)
    if(f.restart || sample.halfEnd)crossed++
    r.p[j]=[p.x,p.y]
    r.b[j]=[f.ball.x,f.ball.y]
    if(j===0)r.gap=Math.hypot(p.x-f.ball.x,p.y-f.ball.y)
  }
}
assert.equal(crossed,0)
assert.equal(actual.length,events.length)
assert.ok(JSON.stringify(events)===JSON.stringify(actual),'Event stream changed')
for (const r of reads)assert.ok([...r.p,...r.b].flat().every(Number.isFinite) && r.p.length===16 && r.b.length===16)
console.log(JSON.stringify({prefix:createHash('sha256').update(JSON.stringify(actual)).digest('hex'),n:actual.length,reads}))

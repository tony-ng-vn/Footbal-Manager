// Independent geometric check on the selected decision and two witnesses.
// Load exactly the same trigonometry as the verified match. Do not play a match.
import {atan2,sin,cos} from './src/small-match/angles.ts'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const p=process.env.QUIET_OUT
const get=file=>JSON.parse(readFileSync(p+'/'+file+'.json'))
const source=readFileSync('src/small-match/player.ts','utf8')
for(const test of [
 'const approachDistance = 2.2',
 'const around = Math.abs(turn) > 1 && d < 2',
 'const linedUp = !around && Math.abs(turn) < .5 && across < .2',
 'if (ball.age || !linedUp || d > approachDistance)',
 'if (!commitment || tick >= commitment.end || distance(ball, commitment.from) > .7)',
 'const seconds = preparing ? options.restartSetup ?? .35 : .35 + setup',
 'const pressure = Math.max(0, ...rivals.map(p => 1 - distance(ball, p) / 3 - p.age))'
])assert.ok(source.includes(test),test)
function approach(row){
 const [x,y]=row.ball,[sx,sy]=row.self,[gx,gy]=row.winner.aim
 const to=atan2(y-sy,x-sx),through=atan2(gy-y,gx-x)
 const diff=through-to
 const angle=atan2(sin(diff),cos(diff))
 const distance=Math.hypot(y-sy,x-sx),across=Math.abs(distance*sin(angle))
 const around=Math.abs(angle)>1&&distance<2
 const candidate=!around&&Math.abs(angle)<.5&&across<.2&&distance<=2.2&&!row.age
 assert.equal(row.action,'shoot')
 assert.equal(row.firstAction,candidate?'shoot':'chase')
 assert.equal(row.timeline[0].swing,candidate?12:0)
 const nearest=row.near
 const seen=Math.hypot(x-nearest.x,y-nearest.y)
 assert.equal(nearest.d,seen)
 // A fresh nearest track maximizes the unprojected pressure term.
 if(nearest.age===0)assert.equal(Math.max(0,1-seen/3),row.pressure)
 return {tick:row.tick,id:row.id,range:row.range,distance,angle,across,around,age:row.age,
  defender:nearest.id,opponentDistance:seen,opponentAge:nearest.age,pressure:row.pressure,
  commandedImmediately:candidate,firstAction:row.firstAction}
}
const a=get('index-trace').example,z=get('index-checks').example
const b=get('comparison-trace').firstReleased,c=get('repeat-trace').example
const first=approach(a),positive=approach(b),repeat=approach(c)
assert.equal(a.timeline.length,1)
assert.equal(a.timeline[0].end,a.firstInterruption.tick-1)
assert.equal(a.timeline[0].start,a.tick)
assert.ok(first.distance<2.2&&Math.abs(first.angle)>.5&&first.across>.2)
assert.ok(z.bothFresh && z.otherEvents.length===0 && z.realMotion>.7 && z.dticks<Math.ceil(.35*20))
assert.equal(a.firstInterruption.chosenAt,z.next.tick)
assert.equal(z.next.chosen,'carry')
assert.equal(c.firstInterruption.action,'press')
assert.equal(b.impacts[0].kind,'strike')
const h=b.impacts[0]
assert.equal(h.t,(h.tick*6+h.substep+h.fraction)/120)
console.log(JSON.stringify({first,positive,repeat,minimumTicks:Math.ceil(.35*20),elapsedTicks:z.dticks,
 motion:z.realMotion,elapsedSeconds:z.dticks/20,actualNextImpulse:z.nextHits[0],actualNextStrike:z.nextHits.find(e=>e.kind==='strike')}))

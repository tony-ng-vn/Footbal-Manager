// Movement-only comparison. See clearance.md for the frozen panel.
// The controller gets a private sensor reading, never the route of a peer.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { motor } from '../../src/small-match/movement.ts'
import { makeSensor } from '../../src/small-match/perception/sight.ts'
import { sin,cos } from '../../src/small-match/angles.ts'
import { drill,runner,rolling,request,withRunners } from './drills.ts'
import { avoid } from './avoid.mjs'

const dist = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const hz = Math.round(1/(DT*TICK_HZ))
const pitch = { length:105,width:68,goalWidth:7.32,goalHeight:2.44 }

function drive(paths,mode,count=2,{reverse=false,swap=false}={}) {
  const pair = paths.map(([x,y,a,s,u,v],i)=>({
    p:runner(x,y,a,s,swap?1-i:i),plan:request({x:u,y:v},a),
  }))
  const d = withRunners({players:pair.map(r=>r.p),ball:rolling(12,-6),seconds:4,
    command:p=>pair.find(r=>p.id===r.p.id).plan},count)
  // Keep the fixed shuttle anchors separate from the moving runners.
  const { players } = drill(d).from
  const [a,b] = players
  if (reverse) players.reverse()
  const look = players.map(()=>makeSensor())
  const legs = new Map(), move = motor(legs), index = players.indexOf(a)
  const arrivals = [null,null]
  let commands, min = Infinity,peak = 0,changed = 0,affected = 0,total = 0,max = 0
  for (let step=0;step<d.seconds/DT;step++) {
    if (step%hz===0) {
      commands = players.map((p,i)=>{
        const goal = d.command(p,step*DT)
        const view = look[i]({ tick:step/hz,self:p,others:players.filter(o=>p!==o),
          ball:{ ...d.ball.position,vx:0,vy:0 } })
        const command = avoid(view,goal,mode)
        if (command!==goal && (p===a || p===b)) changed++
        return command
      })
    }
    const free = { ...a }, leg = legs.get(a.id)
    motor(leg && new Map([[a.id,{ ...leg }]]))([free],[commands[index]],pitch)
    move(players,commands,pitch)
    const dv = Math.hypot(free.vx-a.vx,free.vy-a.vy)
    if (dv>1e-8) affected++
    total += dv
    max = Math.max(max,dv)
    min = Math.min(min,dist(a,b))
    for (const [i,p] of [a,b].entries()) {
      if (arrivals[i]===null && dist(p,pair[i].plan.target)<.25) arrivals[i]=(step+1)*DT
      peak = Math.max(peak,p.speed)
    }
  }
  assert(peak<=6.000001 && min>=.64-1e-6)
  const remaining = [a,b].map((p,i)=>dist(p,pair[i].plan.target))
  return { changed,affected,min,total,max,peak,arrivals,remaining,settled:remaining.every(x=>x<.25) }
}

const straight = [-3,0,0,3,3,0]
const controls = {
  opposing:[straight,[3,0,Math.PI,3,-3,0]],
  cross:[straight,[0,-3,Math.PI/2,3,0,3]],
  mirror:[straight,[0,3,-Math.PI/2,3,0,-3]],
  slower:[[-3.5,0,0,5,4,0],[-1,0,0,1,1.25,0]],
  clear:[[-3,.5,0,3,3,.5],[3,-.5,Math.PI,3,-3,-.5]],
}

const comparisons = []
for (const [name,paths] of Object.entries(controls)) {
  for (const mode of ['original','brake','step','margin']) {
    const result = drive(paths,mode)
    assert.deepEqual(drive(paths,mode,22),result)
    console.log(name,mode,result.affected,result.arrivals)
  }
}

for (const degrees of [28,63,83,117,146,176]) for (const sign of [-1,1]) {
  const angle = sign*degrees*Math.PI/180
  const x = cos(angle), y = sin(angle)
  for (const speed of [1.8,4.8]) for (const range of [2.48,3,3.52,4.8]) {
    const paths = [[-3,0,0,speed,3,0],[-range*x,-range*y,angle,3.4,3*x,3*y]]
    const row = { degrees,sign,speed,range }
    for (const mode of ['original','margin']) {
      const result = drive(paths,mode)
      assert.deepEqual(drive(paths,mode,22),result)
      assert.deepEqual(drive(paths,mode,2,{reverse:true}),result)
      assert.deepEqual(drive(paths,mode,2,{swap:true}),result)
      row[mode] = result
    }
    comparisons.push(row)
  }
}
const count = f=>comparisons.filter(({original:a,margin:b})=>f(a,b)).length
console.log({ cases:comparisons.length,wasClear:count(a=>!a.affected),
  newlyConstrained:count((a,b)=>!a.affected && b.affected),
  changedClear:count((a,b)=>!a.affected && b.changed),
  gained:count((a,b)=>!a.settled && b.settled),lost:count((a,b)=>a.settled && !b.settled),
  stillStalled:count((a,b)=>!a.settled && !b.settled) })
await mkdir('artifacts/contact',{recursive:true})
await writeFile('artifacts/contact/routes.json',JSON.stringify(comparisons)+'\n')

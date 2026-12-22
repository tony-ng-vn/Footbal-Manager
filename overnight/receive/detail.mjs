const lab=process.cwd()+'/research/phase1/receive/'
const {trial}=await import(lab+'opening.ts')
const {receipt, launch, clock}=await import(lab+'score.ts')
const [seed,angle,pressure='close',side=0,mode='base',long]=process.argv.slice(2)
const start={seed:Number(seed),team:Number(side),angle:Number(angle),pressure,long:!!long}
const {replay,views,samples,runner}=trial(start,mode==='moving')
const p=launch(replay,start.team)
if (!p){console.log('no pass',replay.events.slice(0,7)); process.exit(0)}
const result=receipt(replay,p,samples,runner)
console.log(result, result.direct&&clock(result.direct))
console.log('tick  sec runner.x y vx vy speed gap angleToBall myFacing bootgap swing requested vxBall vyBall markerGap age action desiredFacing targetX Y reason')
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
for(const f of replay.frames.slice(6,Math.min(80,Math.ceil((result.direct?.time??1.1)*20)+28))){
const v=views[f.tick],q=v.self,b=v.ball,d=f.intents[1]
console.log([f.tick/20,q.x,q.y,q.vx,q.vy,Math.hypot(q.vx,q.vy),dist(f.ball,q),Math.atan2(f.ball.y-q.y,f.ball.x-q.x),q.facing,dist(f.ball,f.boots[1]),f.boots[1].swing,d.swing,b?.vx,b?.vy,dist(f.players[3],q),v.others.find(x=>x.number===4)?.age??'-',d.action,Math.atan2(Math.sin(d.facing),Math.cos(d.facing)),d.target.x,d.target.y,d.reason].map(x=>typeof x==='number'?x.toFixed(2):x).join(' ').replace(/^/,f.tick+' '))
}
console.log(replay.events.filter(e=>e.kind==='strike'||e.team!==start.team||e.kind==='out').slice(0,5))

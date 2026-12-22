const lab=process.cwd()+'/research/phase1/receive/'
const {trial, setup}=await import(lab+'opening.ts')
const {receipt, launch, path}=await import(lab+'score.ts')
for(const seed of [9862000,9862001,9862002])for(const angle of [-1,1])for(const pressure of ['close','free']) {
  const start={seed,team:0,angle,pressure}
  const {replay,views,samples,runner}=trial(start)
  const pass=launch(replay,0)
  const result=pass&&receipt(replay,pass,samples,runner)
  console.log(seed,angle,pressure, path(replay,runner,0,1.2).toFixed(2),replay.events.filter(e=>e.time<2.6).slice(0,10).map(e=>[e.time.toFixed(3),e.kind,e.player,e.action,e.speed?.toFixed(1)].join('/')).join(' '),result?.detail?.runnerSpeed.toFixed(2))
  if(seed===9862000&&angle===-1&&pressure==='close') {
    console.log('tick runner x y vx vy opponent-seen age ball x y vx vy action facing target x y swing gap')
    for(const f of replay.frames.slice(0,43)){
      const v=views[f.tick],p=v.self,b=v.ball,d=f.intents[1]
      console.log([f.tick,p.x,p.y,p.vx,p.vy,v.others.find(x=>x.number===4)?.age??'-',b?.x,b?.y,b?.vx,b?.vy,d.action,d.facing,d.target.x,d.target.y,d.swing,Math.hypot(f.ball.x-p.x,f.ball.y-p.y)].map(x=>typeof x==='number'?x.toFixed(2):x).join(' '))
    }
  }
}

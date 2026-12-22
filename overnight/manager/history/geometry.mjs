import { readFileSync } from 'node:fs'
const {openPlay,snapshot}=await import(process.cwd()+'/'+process.env.M+'/playback.mjs')
const fmt=p=>[+p.x.toFixed(2),+p.y.toFixed(2)]
for (const raw of JSON.parse(readFileSync(process.env.O+'/working.tmp'))) {
 const play=openPlay(raw), k=play.actorIndex
 console.log(play.name, 'key',k,play.nearest.id)
 for(const [j,s] of play.sides.entries()){
  const q=snapshot(play,s,play.choice)
  console.log(j,'gate',fmt(q.players[k]),fmt(q.ball),q.view.gaze,q.view.target,q.view.aim, q.view.seen,q.view.receiver)
  const d=play.roster.map((p,i)=>[p.id,fmt(q.players[i]),Math.hypot(q.players[i].x-q.players[k].x,q.players[i].y-q.players[k].y).toFixed(2)]).sort((a,b)=>a[2]-b[2])
  console.log(d.slice(0,6))
  console.log(s.events.map(e=>[e.time.toFixed(4),e.kind,e.player,e.action??'',e.decisionTick??''].join(' ')))
  for (let t=play.lo;t<=play.hi+.01;t+=.5){
    const v=snapshot(play,s,t)
    console.log(t.toFixed(2),'self',fmt(v.players[k]),'nearest at choice',fmt(v.players[play.roster.findIndex(p=>p.id===play.nearest.id)]),'ball',fmt(v.ball),v.view.action,v.view.ball?.[2])
  }
 }
}

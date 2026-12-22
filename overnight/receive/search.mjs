const lab=process.cwd()+'/research/phase1/receive/'
const {trial}=await import(lab+'opening.ts')
const {receipt, launch, clock}=await import(lab+'score.ts')
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
let rows=[]
for(let seed=9862000;seed<9862032;seed++)for(let angle of [-1,1])for(let pressure of ['close','free','early']){
 const {replay,views,samples,runner}=trial({seed,angle,team:0,pressure})
 const p=launch(replay,0),r=p&&receipt(replay,p,samples,runner)
 let detail={}
 if(r?.direct){
  const t=r.direct.time
  const j=Math.ceil(t*120),snap=samples[j], prev=samples[j-24]
  const gap=s=>s&&dist(s.players[1],s.players[3])
  const after=replay.frames.filter(f=>f.tick/20>t&&f.tick/20<t+.4)
  const e=r.detail, rival=r.rival?.time-t
  detail={receive:e.receive,move:e.runnerSpeed>=1,v:e.runnerSpeed,ball:r.direct.speed,gap:gap(snap),closing:gap(prev)-gap(snap),hold:after.filter(f=>f.intents[1].action==='hold').length,control:!!e.control,second:e.second?.action,delay:e.second?.time-t,later:e.later?.gap,rival:rival>0&&rival<1.25?rival:null}
 }
 rows.push({seed,angle,pressure,kick:p?.time,who:r?.first?.player,...detail})
}
for(const pressure of ['close','free','early']){
 const a=rows.filter(r=>r.pressure===pressure)
 console.log(pressure,a.length,...['kick','who','receive','move','control','second','hold','rival'].map(k=>[k,a.filter(r=>r[k]).length]),'moving chain',a.filter(r=>r.move&&r.second&&r.receive).length)
}
console.log('moving, opposed, lost:')
console.table(rows.filter(r=>r.pressure==='close'&&r.receive&&r.move&&!r.second).map(r=>({...r,unop:rows.find(u=>u.angle===r.angle&&u.seed===r.seed&&u.pressure==='free').second})))
console.log('opposed moving control no second')
console.log(rows.filter(r=>r.pressure!=='free'&&r.move&&r.receive&&r.control&&!r.second).slice(0,6))

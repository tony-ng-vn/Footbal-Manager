import { pathToFileURL } from 'node:url'
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href)
const {reference} = await load('src/eleven/match.ts')
const {opening,passages} = await load('research/phase1/integration/passage.ts')
const {follow} = await load('research/phase1/integration/screen.ts')
const {strip} = await load('src/eleven-view/presentation.ts')
const {Vector3} = await load('node_modules/three/build/three.module.js')
const {TICK_HZ:hz}=await load('src/types.ts')
const inside=(c,p,h)=>{
  const v=new Vector3(p.x,h,p.y).project(c)
  return Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1
}
const rows=[]
for(const seed of [83167,2201]){
  const cfg=reference(seed)
  const a=opening(cfg)
  const runs=passages(a).filter(p=>p.pressure).map(p=>[p.player,p.support,p.contact.decisionTick,p.contact.time])
  if(seed===83167) runs.push(['home-2',180,220])
  for(const [player,first,last,time] of runs) {
    const row={seed,player,first,last,ticks:last-first+1}
    for (const name of ['ball','follow']){
      let visible=0,ballVisible=0,atTouch,section,shot
      for (let t=first;t<=last;t++) {
        if(!section||t>=section.limit) {
          section=strip(a,cfg,t)
          shot=follow(section.frames,cfg,1.6,section.reel.cuts,name==='ball'?undefined:player)
        }
        const c=shot(t-section.first),f=a.frame(t),p=f.players.find(p=>p.id===player)
        if(inside(c,p,0)&&inside(c,p,1.9)) visible++
        if(inside(c,f.ball,f.ball.z+.11)) ballVisible++
        if(time && t===last) {
          const u=time*hz-section.first
          const b=section.reel.pose(u).ball
          atTouch=inside(shot(u),b,b.z+.11)
        }
      }
      row[name]={visible,ballVisible,atTouch}
    }
    rows.push(row)
  }
}
console.log(JSON.stringify(rows,null,2))

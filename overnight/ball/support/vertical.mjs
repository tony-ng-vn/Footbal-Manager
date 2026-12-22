import {load,traceTo,save,digest,v,url,at,DT,H,BR,D,mag,minus,energy} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
const [, ,label,key,...names]=process.argv
const {rng}=await import(url('src/random.ts'))
const {runner,request}=await import(url('research/contact/drills.ts'))
const api=await load(names)
const cases=[]
for(let seed=+key;seed<+key+4;seed++){
  const r=rng(seed+92000)
  for(let i=0;i<8;i++){
    const x=i===0?0:.096*r(),down=.6+2.9*r(),z=H+.0004+.0026*r(),edge=.002+.012*r(),leave=.22+.57*r()
    const make=(kind,x,z,vx,vz,swing,steps=1,dx=0)=>cases.push({seed,i,kind,x,z,vx,vz,swing,steps,dx,leave})
    make('drop',x,z,0,-down,0,36)
    make('release',BR-edge,H,0,0,0,1,-edge/leave)
    make('missingTop',BR+.0005+.008*r(),z,0,-down,5)
    make('wide',D+.0005+.006*r(),z,0,-down,5)
    make('above',x,H+.001+.003*r(),0,-.02,5)
    make('diverging',BR+.04+.04*r(),z,.4+r(),-down,5,6)
    make('stationary',x,H,0,0,0,12)
  }
}
const summaries=[]
for(const model of names) {
  const info=api.info[model],data=[],checks=[]
  for(const row of cases){
    const {x,z,vx,vz,swing,kind,steps,dx,leave}=row
    const two=[]
    for(const s of [1,-1]){
      const pl=runner(-.4*s,0,s<0?Math.PI:0),command=request(pl,pl.facing,swing)
      const foot={x:0,y:0,phase:0,swing:0,plant:-1},end={...foot,x:s*dx,swing}
      const ankles=new Map(),spent=new Set(),m=meter(12),paths=separationObserver(m.observe,12)
      let start=[foot],ball={position:v(x*s,0,z),velocity:v(vx*s,0,vz),spin:v()},badAnkle=0
      let unrestricted=structuredClone(ball),minZ=z
      const first=structuredClone(ball)
      for(let k=0;k<steps;k++){
        const feet=[end]
        if(ankles.size)info.recover(ankles,feet,ball,start)
        const args=[ball,[pl],[command],{start,end:feet,spent,ankles},0]
        const trace=paths.observe(k,args)
        traceTo(trace)
        const out=info.solve(...args)
        trace.finish(out);traceTo()
        ball=out.ball
        info.yieldToBall(ankles,feet,ball)
        trace.retained(ball,feet,ankles)
        if(ankles.size)badAnkle++
        minZ=Math.min(minZ,ball.position.z)
        start=feet
        unrestricted=at(unrestricted,DT)
      }
      const episodes=paths.summary(m.summary().peak).all.distinct,loads=m.hits.length
      const restored=at(first,DT*(1-leave))
      const releaseError=Math.max(Math.abs(restored.position.z-ball.position.z),Math.abs(restored.velocity.z-ball.velocity.z))
      const raisedOK=ball.position.z===H&&ball.velocity.z===0&&minZ>=H-1e-9&&!badAnkle&&ball.position.x===x*s&&ball.velocity.x===0
      const az=m.groups[0]
      const raw=m.groups.map(g=>({t:g.time,vz:g.outgoing.z,spin:g.spinOut,j:g.loads[0].J,balance:g.balance,kind:g.loads[0].kind,gap:g.loads[0].gap,normal:g.loads[0].normal}))
      const issue=kind==='drop'?(!az||az.outgoing.z<=0||!raisedOK||m.hits.some(h=>h.normal.z!==1||h.kind!=='touch')||loads!==episodes||loads>4):
        kind==='stationary'?(!raisedOK||loads>0):
        kind==='release'?(!!loads||releaseError>1e-8||ball.velocity.z>=0):
        (!!loads||!!spent.size||digest(ball)!==digest(unrestricted))
      const point={s,loads,episodes,badAnkle,minZ,ball,raw,spent:spent.size,issue,releaseError:kind==='release'?releaseError:undefined,
        verticalSupportNs:m.supports.reduce((a,q)=>a+q.verticalNs,0),balance:Math.max(0,...m.groups.map(g=>g.balance))}
      two.push(point)
    }
    const [a,b]=two
    const mirror=a.loads!==b.loads||a.episodes!==b.episodes||a.ball.position.x!==-b.ball.position.x||a.ball.position.z!==b.ball.position.z||a.ball.velocity.z!==b.ball.velocity.z||a.issue!==b.issue
    data.push({row,two,mirror})
  }
  for(const kind of new Set(cases.map(c=>c.kind))){
    const group=data.filter(d=>d.row.kind===kind),samples=group.map(d=>d.two[0])
    const sum=f=>samples.reduce((a,c)=>a+f(c),0)
    checks.push({kind,cases:samples.length,failed:sum(c=>+c.issue),mirrors:group.filter(d=>d.mirror).length,loads:sum(c=>c.loads),episodes:sum(c=>c.episodes),
      maxLoads:Math.max(...samples.map(c=>c.loads)),maxBalance:Math.max(...samples.map(c=>c.balance)),spent:sum(c=>c.spent),
      maxReleaseError:kind==='release'?Math.max(...samples.map(c=>c.releaseError)):undefined})
  }
  summaries.push({model,checks})
  console.log(model,JSON.stringify(checks.map(c=>[c.kind,c.failed,c.mirrors,c.loads,c.episodes,c.maxLoads,c.spent,c.maxReleaseError])))
  save(label+'-vertical-'+model+'.json',data)
}
save(label+'-vertical.json',summaries)

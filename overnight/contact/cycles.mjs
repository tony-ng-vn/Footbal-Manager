import {from,save,O,lines,hash,dist,dir} from './lib.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {play,lanes,summary} from './compare.mjs'
import {screen} from './live.mjs'
const {solver}=await from('contact/step')
const {turf}=await from('feet/feet')
const {markers,label}=await from('encounter/geometry')
const {piece,locate,gap}=await from('contact/sweep')
const output=[]
for(const [kind,groups] of [['timing',['controls','validation','final','broad']],['encounter',['validation','broad','return','open']]]){
 for(const group of groups){
  const name=kind+'-'+group
  const rows=JSON.parse(gunzipSync(readFileSync(O+'/results/'+name+'.json.gz'))).rows
  const original=lines(kind+'/frozen/'+group)
  for(const [i,row] of rows.entries())for(const [arm,rec] of Object.entries(row.arms)){
    const m=rec.now
    if(!m.ledger)continue
    const groups=new Map()
    for(const [k,f,s,fault] of m.ledger.at){
      if(fault)continue
      for(const name of s)if(name!=='pitch'){
        const foot=name.split('/').slice(0,2).join('/')
        const key=k+'-'+foot
        if(!groups.has(key))groups.set(key,{k,foot,n:0})
        groups.get(key).n++
      }
    }
    for(const {k,foot,n} of groups.values()){
      if(n<2)continue
      const spec=kind==='timing'?{start:original[i].input}:original[i].spec
      const actors=lanes(kind==='timing'?'solo':group,spec)[arm]
      const {r,m:live,events}=play(spec.start,actors)
      assert.equal(hash(m),hash(summary(live,events)))
      const paths=Object.values(r.people).map(p=>({id:p.config.id,side:p.config.side,a:p.poses[k],b:p.poses[k+1]}))
      const list=markers(paths),state=r.balls[k]
      const originalStep=events.filter(x=>x.k===k)
      const local=[]
      for(const parts of [1,2,4,8,16]){
        const calc=solver(turf,parts),hits=[]
        const res=calc.interval(k,state,paths,hits,screen)
        const onsets=calc.events.filter(e=>e.outgoing&&e.contacts[0].name.startsWith(foot+'/'))
        const contacts=onsets.map(x=>x.contacts[0])
        const cost=contacts.reduce((a,c)=>a+c.required,0)
        const pressure=contacts.reduce((a,c)=>a+c.pressure,0)
        const limit=Math.max(0,...contacts.map(c=>c.allowance))
        const cap=Math.max(0,...contacts.map(c=>c.momentum))
        const releases=[]
        for(let j=1;j<onsets.length;j++){
           const a=onsets[j-1],b=onsets[j],start=a.contacts[0].name
           const closed=b.contacts[0].name
           const marker=list.find(x=>label(x)===start)
           let peak=0
           const inside=calc.events.filter(e=>e.time>=a.time&&e.time<=b.time)
           // Peak reconstructed on the original free pieces only. The
           // split runs also have integration cuts that change their paths.
           if(parts===1)for(let h=0;h<inside.length-1;h++){
             const e=inside[h],dt=inside[h+1].time-e.time
             const arc=piece(e.outgoing,turf,dt)
             for(let l=0;l<=64;l++) {
               const t=arc.h*l/64
               peak=Math.max(peak,gap(arc.at(t),locate(marker,e.fraction/120+t)))
             }
           }
           releases.push({label:start,next:closed,peak_um:parts===1?1e6*peak:null,delay_us:(b.time-a.time)*1e6})
        }
        local.push({parts,cost,pressure,limit,cap,releases,stop:res.stop,
          times:contacts.map((c,i)=>[onsets[i].time,c.name,c.approach,c.prescribed,c.required,c.pressure]),
          dx_mm:1e3*dist(res.ball.position,r.balls[k+1].position),dv:dist(res.ball.velocity,r.balls[k+1].velocity)})
      }
      const recorded=originalStep.filter(e=>e.outgoing&&e.contacts[0].name.startsWith(foot+'/'))
      const first=local[0]
      assert.equal(first.times.length,n)
      assert.deepEqual(recorded.map(e=>e.time),first.times.map(t=>t[0]))
      assert.ok(first.dv<1e-9)
      const record={name,key:row.key,side:row.side,arm,k,foot,n,old:rec.old.seq,seq:m.seq,clean:m.clean,stop:m.stop,local,originalStep}
      output.push(record)
      console.log([row.key,row.side,arm,k,foot].join('/'),n,m.clean,m.stop?.reason??'-','mixed',first.releases.some(x=>x.label!==x.next),
         'min um',Math.min(...first.releases.map(x=>x.peak_um)).toPrecision(5),'min us',Math.min(...first.releases.map(x=>x.delay_us)).toPrecision(5),
         'demand',first.cost.toFixed(4),first.limit.toFixed(4),'pressure',first.pressure.toFixed(4),first.cap.toFixed(4),
         'counts',local.map(v=>v.times.length).join('/'),'maxdv',Math.max(...local.map(v=>v.dv)).toPrecision(4))
    }
  }
 }
}
assert.equal(output.length,12)
save(process.argv[2],output)

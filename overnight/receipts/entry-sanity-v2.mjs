// Deliberately independent event walk and CSV reads for long first-time arrivals.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const raw=f=>fs.readFileSync(path.join(import.meta.dirname,f))
const from=f=>JSON.parse(raw(f))
const sum=b=>createHash('sha256').update(b).digest('hex')
const distance=from('entry-distance.json'), clock=from('entry-clock.json'),bins=from('pitch-3.json')
const checks=[],longCases=[]
function empty(){
 return {short:0,fromDeep:0,entry:0,deep:0,times:[0,0,0,0,0],long:[0,0,0,0,0]}
}
function measure(r,key,dt,x,y,ex,ey,pair){
 assert(dt>0)
 if(x< -17.5||x>=17.5||ex<17.5)return
 const len=Math.sqrt((ex-x)**2+(ey-y)**2)
 for(const [i,t] of [2,4,6,10,5400].entries())if(dt<=t+1e-9){
    r.times[i]++
    if(len>30)r.long[i]++
 }
 if(len>30)longCases.push({key,dt,len,pair})
 if(dt>4+1e-9)return
 r.entry++
 const deep=x<105/18
 if(deep)r.deep++
 if(len>=8&&len<=16&&len/dt>=6&&len/dt<=14){r.short++;if(deep)r.fromDeep++}
}
function check(r,key,cs){
 const ds=distance.perGame[key][0]
 assert.equal(ds.all.n,r.entry)
 assert.equal(ds.all.deep,r.deep)
 assert.equal(ds.short.n,r.short)
 assert.equal(ds.short.deep,r.fromDeep)
 assert.equal(ds.over30.n,r.long[1])
 assert.deepEqual(cs.map(row=>row.mateMiddleEntry??0),r.times)
 assert.deepEqual(cs.map(row=>row.mateMiddleEntryLong??0),r.long)
 checks.push({key,...r})
}
for(const [idx,{games}] of bins.batches.entries())for(const [seed,scenes] of Object.entries(games))for(const [setting,match] of Object.entries(scenes)){
 const key=seed+'-'+setting
 const dir=idx===0&&['000','111'].includes(setting)?'full/joint'+(setting==='111'?'-swap/':'/')+seed:'factor/'+setting+'/'+seed
 const meta=from(dir+'/summary.json')
 const records=zlib.gunzipSync(raw(dir+'/events.json.gz'))
 assert.equal(sum(records),meta.eventHash)
 const ordered=JSON.parse(records).filter(e=>e.kind!=='control')
 const events=ordered.map(e=>['strike','touch'].includes(e.kind))
 const tests=empty()
 for(let i=1;i<ordered.length-1;i++){
    const p=ordered[i]
    if(p.kind!=='strike'||p.action!=='pass'||!events[i-1])continue
    let j=i,k=i,contested=false
    while(j>0&&Math.abs(ordered[j-1].time-p.time)<=1e-9)j--
    while(k<ordered.length&&Math.abs(ordered[k].time-p.time)<=1e-9)k++
    if(ordered.slice(j,k).some((v,b)=>events[j+b]&&v.team!==p.team))continue
    if(!events[k])continue
    const q=ordered[k]
    if(p.player===q.player||p.team!==q.team||p.time<2700&&q.time>=2700)continue
    for(let m=k+1;m<ordered.length&&ordered[m].time-q.time<=1e-9;m++)if(events[m]&&ordered[m].player!==q.player)contested=true
    if(contested)continue
    const sign=(p.team===0?1:-1)*(p.time<2700?1:-1)
    measure(tests,key,q.time-p.time,sign*p.position.x,p.position.y,sign*q.position.x,q.position.y,[p.time,p.player,q.time,q.player,p.speed])
 }
 assert.equal(match.entries.length,tests.entry)
 check(tests,key,clock.games[key].s)
}
const base=checks.filter(g=>g.key.endsWith('-000')&&Number(g.key.split('-')[0])<9800000)
assert.equal(base.length,6)
for(let n=1;n<=2;n++){
 const tests=empty(),label='Real'+n
 const rs=raw('arrival-events-'+n+'.csv').toString().trim().split(/\r?\n/).slice(1).map(r=>r.split(','))
 assert(rs.every(r=>r.length===14))
 const episode=r=>r[0]+'-'+r[3]+'-'+r[4]
 const stopped=new Set(rs.filter(r=>r[1]==='SET PIECE').map(episode))
 if(n===1){
   const setPiece=rs.find(r=>r[1]==='PASS'&&r[4]==='43113')
   assert(stopped.has(episode(setPiece)))
   assert(!stopped.has(episode))
 }
 for(const r of rs){
    if(r[1]!=='PASS'||/CLEARANCE|HEAD|GOAL KICK/.test(r[2])||stopped.has(episode(r))||!r[9]||!r[8]||r[8]===r[9])continue
    const dt=(r[6]-r[4])/25
    if(!(dt>0))continue
    assert([10,11,12,13].every(i=>r[i]!==''&&Number.isFinite(+r[i])))
    const toward=(n===1?1:-1)*(r[0]==='Home'?1:-1)*(r[3]==='1'?1:-1)
    measure(tests,label,dt,toward*(+r[10]-.5)*105,(+r[11]-.5)*68,toward*(+r[12]-.5)*105,(+r[13]-.5)*68,[+r[5],r[8],+r[7],r[9]])
 }
 check(tests,label,clock.groups[label].s)
}
assert.equal(checks.length,102)
assert.equal(longCases.length,29)
const reduce=(rows,f)=>rows.reduce((acc,v)=>acc+f(v),0)
const summary={baseline:{times:clock.windows.map((_,i)=>reduce(base,v=>v.times[i])),long:clock.windows.map((_,i)=>reduce(base,v=>v.long[i])),deep:reduce(base,v=>v.deep)},checks,longCases}
const out=path.join(import.meta.dirname,'entry-sanity.json')
if(process.argv.includes('--save'))fs.writeFileSync(out,JSON.stringify(summary,null,1)+'\n',{flag:'wx'})
else assert.deepEqual(from('entry-sanity.json'),summary)
console.log(checks.length,'games reconciled',summary.baseline)
console.log('long passes',[...longCases].filter(x=>!x.key.startsWith('Real')).map(q=>[q.key,+q.dt.toFixed(3),+q.len.toFixed(2)]))

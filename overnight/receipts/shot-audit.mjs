// Run with Node 24 or newer. Check the page ledger against the raw match event stream.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const base=import.meta.dirname
const load=f=>fs.readFileSync(path.resolve(base,f))
const json=f=>JSON.parse(load(f))
const sum=b=>createHash('sha256').update(b).digest('hex')
const tag=Number(process.argv[2])
assert.ok([1,2,3].includes(tag))
const routes=process.argv.includes('--pitch')
const source=load((routes?'pitch-':'shot-ledger-')+tag+'.json')
if (process.argv.includes('--page')){
 const template=load('shot-page.html').toString()
 assert.equal(template.split('__LEDGER__').length,2)
 const page=load('../Shot map.html').toString()
 const match=page.match(/<script id="ledger" type="application\/json">([\s\S]*?)<\/script>/)
 assert.ok(match)
 assert.equal(match[1],source.toString().trim())
 assert.equal(page,template.replace('__LEDGER__',source.toString().trim()))
 assert(!page.includes('<iframe')&&!page.includes('<script src')&&!page.includes('fetch('))
 console.log('offline',sum(page),page.length)
}
const data=JSON.parse(source)
const ref=json('factor/000Z/83167/fixture.json')
const sets=['83167 2201 2202 2203 2204 2205','9898100 9898101 9898102 9898103','9898104 9898105 9898106 9898107']
assert.equal(data.batches.length,tag)
assert.deepEqual(data.rosters,ref.teams.map(team=>team.roster.map(p=>p.name)))
assert.equal(data.rosters.flat().length,22)
assert.equal(new Set(data.rosters.flat()).size,22)
assert.equal(data.reference.games,760)
const fields=['width','line','press','direct','support']
const letters='WLPDS'
const EPS=1e-9
const physical=e=>e.kind==='touch'||e.kind==='strike'
const spot=(e,t)=>e.position.x*(t?-1:1)*(e.time<2700?1:-1)
const half=t=>Number(t>=2700)
function match(g,arm,seed){
 const folder=Number(seed)<9800000&&['000','111'].includes(arm)?'full/joint'+(arm==='111'?'-swap':'')+'/'+seed:'factor/'+arm+'/'+seed
 const header=json(folder+'/summary.json')
 const tape=zlib.gunzipSync(load(folder+'/events.json.gz'))
 const events=JSON.parse(tape)
 assert.equal(header.tick,108000)
 assert.equal(header.eventHash,sum(tape))
 assert.equal(header.events,events.length)
 assert.equal(header.seed,Number(seed))
 assert.deepEqual(g.goals,header.score)
 if(folder.startsWith('factor/')){
   const f=json(folder+'/fixture.json')
   assert.equal(f.seed,+seed)
   assert.equal(f.halfSeconds,2700)
   assert.equal(f.homeDirection,1)
   assert.deepEqual(f.pitch,ref.pitch)
   for(const [i,t] of f.teams.entries()){
     assert.deepEqual(t.roster,ref.teams[i].roster)
     for(const [n,k] of fields.entries()){
       const side=i^Number(arm[2])^Number(letters[n]===arm[3])
       assert.equal(t.plan[k],data.parameters[side][k])
     }
     for(const [j,role] of t.plan.roles.entries()){
       for(const k of ['home','duty','attack','defend']){
         const sourceTeam=i^Number(arm[k==='home'?0:1])
         assert.deepEqual(role[k],ref.teams[sourceTeam].plan.roles[j][k])
       }
     }
   }
 }
 // Recount on neighbouring contact groups, omitting control labels.
 const rec=events.filter(e=>e.kind!=='control')
 const rows=[],other=[],goals=[0,0],passes=[0,0],third=[0,0],box=[0,0]
 const middle=[0,0],met=[0,0],entries=[]
 let lastStrike,open=false
 let boxes=[false,false],prior=-100,switched=false
 for(let n=0;n<rec.length;){
    const first=rec[n]
    const group=[]
    do{group.push(rec[n++])}while(n<rec.length&&rec[n].time-first.time<=EPS)
    for(const e of group) {
      if(e.kind==='goal'){
        goals[e.team]++
        if(!lastStrike||lastStrike.action!=='shoot'||lastStrike.team!==e.team)other.push([e.team,e.time,lastStrike?.player??null,lastStrike?.action??null])
      }
      if(e.kind==='restart'){
        if(e.time===2700&&e.restart==='kickoff')switched=true
        lastStrike=undefined
      }
      if(!physical(e)){boxes=[false,false];open=false;continue}
      assert.equal(switched,half(e.time)===1)
      const i=e.team
      for (const k of [0,1]) {
        const inside=spot(e,k)>=36&&Math.abs(e.position.y)<=20.16
        if(!inside||e.time-prior>4)boxes[k]=false
        if(inside&&i===k&&!boxes[k]){box[k]++;boxes[k]=true}
      }
      prior=e.time
      if(e.kind==='strike'){
        lastStrike=e
        if(e.action==='shoot'){
          const j=Number(e.player.split('-')[1])
          assert.equal(e.player,(i?'away-':'home-')+j)
          assert(data.rosters[i][j-1])
          const dir=switched?-1:1
          rows.push([i,j,e.time,dir*e.position.x,dir*e.position.y,e.speed])
        }else if(e.action==='pass'){
          passes[i]++
          // Only count distinct, team-only, open-play first arrivals.
          const f=rec[n]
          const central=open&&spot(e,i)>=-17.5&&spot(e,i)<17.5
          if(central)middle[i]++
          if(open&&!group.some(t=>physical(t)&&t.team!==i)&&f&&physical(f)&&f.team===i&&f.player!==e.player&&f.time-e.time<=4+EPS&&half(f.time)===half(e.time)){
            let solo=true
            for(let x=n+1;x<rec.length&&rec[x].time-f.time<=EPS;x++)if(physical(rec[x])&&rec[x].player!==f.player)solo=false
            if(solo&&central)met[i]++
            if(solo&&spot(f,i)>=17.5){
              third[i]++
              if(central){
                const dir=switched?-1:1
                entries.push([i,Number(e.player.split('-')[1]),Number(f.player.split('-')[1]),e.time,dir*e.position.x,dir*e.position.y,dir*f.position.x,dir*f.position.y,f.time])
              }
            }
          }
        }
      }
      open=true
    }
 }
 assert.equal(switched,true)
 for (const [name,pair] of Object.entries({goals,passes,third,box}))assert.deepEqual(pair,g[name],folder+' '+name+' '+JSON.stringify([pair,g[name]]))
 if(routes){
  assert.deepEqual(g.middle,middle)
  assert.deepEqual(g.met,met)
  assert.equal(g.entries.length,entries.length)
  for(const [j,r] of entries.entries()){
    const tol=[0,0,0,0.000005001,0.000050001,0.000050001,0.000050001,0.000050001,0.000005001]
    const p=g.entries[j]
    assert.equal(p.length,9)
    assert(r.every((x,k)=>Number.isFinite(p[k])&&Math.abs(p[k]-x)<=tol[k]))
    assert.equal(Math.sign(p[6]),p[0]===0?1:-1)
    assert(p[3]<p[8]&&p[1]!==p[2])
  }
 }
 assert.equal(rows.length,g.shots.length)
 assert.equal(other.length,g.other.length)
 other.forEach(([t,at,id,action],j)=>{
    const [team,time,p,a]=g.other[j]
    assert.deepEqual([t,id,action],[team,p,a])
    assert(Math.abs(time-at)<=0.000050001)
 })
 rows.forEach((r,j)=>{
   const w=g.shots[j]
   assert.equal(w.length,6)
   const tol=[0,0,0.000005001,0.000050001,0.000050001,0.000500001]
   assert(r.every((x,k)=>Number.isFinite(w[k])&&Math.abs(w[k]-x)<=tol[k]))
   assert(w[3]>=-52.61&&w[3]<=52.61&&Math.abs(w[4])<=34.11)
 })
 return [1,rows.length,other.length,...goals,entries.length]
}
let total=[]
for(const [n,set] of data.batches.entries()){
 assert.deepEqual(set.seeds,sets[n].split(' '))
 assert.equal(set.modes.length,[8,9,4][n])
 assert.deepEqual(Object.keys(set.games).sort(),[...set.seeds].sort())
 const count=[0,0,0,0,0,0]
 for(const s of set.seeds){
   assert.deepEqual(Object.keys(set.games[s]).sort(),[...set.modes].sort())
   for(const arm of set.modes){
     assert.match(arm,/^[01]{3}[WLPDS]?$/)
     const out=match(set.games[s][arm],arm,s)
     out.forEach((v,j)=>count[j]+=v)
   }
 }
 total.push(count)
}
assert.deepEqual(total[0].slice(0,3),[48,576,4])
console.log('games shots other homeGoals awayGoals arrivals',total)
console.log('ledger',sum(source))

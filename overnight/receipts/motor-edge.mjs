// One unmodified opening and a disposable motor fork. No subsequent decisions in that fork.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
const [kind,mode,...numbers]=process.argv.slice(2)
assert.ok(['control','fork','repeat','pilot'].includes(kind))
assert.ok(['base','flip','swap'].includes(mode))
const hash=a=>createHash('sha256').update(a).digest('hex')
const data=fileURLToPath(new URL('.',import.meta.url))
const root=process.cwd()+'/src/'
const path=s=>pathToFileURL(root+s+'.ts').href
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(git('diff','HEAD','--name-only','--','src'),'')
const head=git('rev-parse','HEAD:src'), program=hash(readFileSync(fileURLToPath(import.meta.url)))
let screen=[],pending=null,current,options={},notify=0
const act=kind!=='control'
function once(src,a,b){assert.equal(src.split(a).length,2,a);return src.replace(a,()=>b)}
if(act)registerHooks({load(url,ctx,next){
 const base=next(url,ctx)
 if(url===path('eleven/decisions')){
   const f=readFileSync(fileURLToPath(url),'utf8')
   const intro='let tolerance = restart ? 0 : 2'
   let g=once(f,intro,'let __probe; '+intro)
   const calc='x -= depth * Math.max(0, half - room / front)'
   g=once(g,calc,'const raw=x; '+calc+'; if(!restart&&line!==undefined&&x>line-1&&x-(line-1)<=1e-12&&depth===front&&room>0&&room<front*half&&![\'invert\',\'pivot\',\'false-nine\',\'eight\'].includes(role.duty)&&raw===depth*half+(slide*forward+plan.line))__probe={tick:view.tick,id:self.id,sign,line,depth,front,room,half,slide,forward,planLine:plan.line,role:role.duty,x,raw}')
   const a=g.indexOf('  const target = { x: sign * clamp(x, -half + 1, half - 1)')
   const end='  return { action, target, facing, swing: 0, reason }'
   const b=g.indexOf(end,a)
   assert.ok(a>0&&b>a&&b-a<850)
   const block=g.slice(a,b+end.length)
   const extra='  if(__probe&&tolerance===.6&&action===\'support\'){const choose=(tolerance:number)=>{\\n'+block+'\\n};globalThis.__observeShift(__probe,choose(.6),choose(2))}\\n'
   g=once(g,block,extra.replaceAll('\\n','\n')+block)
   notify++
   return {...base,source:g}
 }
 if(url===path('small-match/movement')){
   const f=readFileSync(fileURLToPath(url),'utf8')
   const begin='return (players, intents, pitch) => {'
   notify++
   return {...base,source:once(f,begin,begin+'globalThis.__legState(legs,players,intents,pitch);')}
 }
 return base
}})
const {match,reference}=await import(path('eleven/match'))
const {motor}=await import(path('small-match/movement'))
assert.equal(notify,act?2:0)
const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const speed=(a,b)=>Math.hypot(a.vx-b.vx,a.vy-b.vy)
const heading=(a,b)=>Math.abs(Math.atan2(Math.sin(a.facing-b.facing),Math.cos(a.facing-b.facing)))
const spin=a=>[a.x,a.y,a.vx,a.vy,a.facing]
function roll(legs,body,intents,pitch,i,choice){
 const alt=[...intents]
 if(i!==null)alt[i]=choice
 const people=body.map(p=>({...p}))
 const m=motor(new Map([...legs].map(([k,h])=>[k,{...h}])))
 let feet
 for(let j=0;j<6;j++)feet=m(people,alt,pitch)
 return {people,feet}
}
globalThis.__observeShift=(audit,logged,alternate)=>screen.push({audit,logged,alternate})
globalThis.__legState=(legs,body,intents,pitch)=>{
 if(!screen.length)return
 const cohort=screen;screen=[]
 let ref=null
 for(const {audit,logged,alternate} of cohort){
   const {tick,id}=audit
   const i=body.findIndex(p=>p.id===id)
   const command=intents[i]
   if(command.action!==logged.action||command.reason!==logged.reason){
     options.filtered++
     continue
   }
   assert.equal(tick,current)
   assert.equal(delta(command.target,logged.target),0)
   assert.equal(heading(command,logged),0)
   assert.equal(command.swing,0)
   ref??=roll(legs,body,intents,pitch,null,null)
   const other=roll(legs,body,intents,pitch,i,alternate)
   const a=ref.people[i],b=other.people[i],p=body[i]
   const max=Math.max(...ref.people.map((q,j)=>i===j?0:delta(q,other.people[j])))
   const d=delta(a,b)
   const row={tick,id,audit,plant:legs.get(id)?.plant??-1,target:delta(command.target,alternate.target),
      askedTurn:heading(command,alternate),shift:d,turn:heading(a,b),velocity:speed(a,b),boot:delta(ref.feet[i],other.feet[i]),collateral:max,
      pace:p.speed,actualTravel:delta(a,p),otherTravel:delta(b,p)}
   options.rows.push(row)
   if(!options.largest||d>options.largest.shift||(!options.unchanged&&d<1e-12)){
      assert.deepEqual(roll(legs,body,intents,pitch,i,alternate),other)
      const o={...row,command,alternate,before:spin(p),original:spin(a),replayed:spin(b)}
      if(!options.largest||d>options.largest.shift)options.largest=o
      if(!options.unchanged&&d<1e-12)options.unchanged=o
   }
 }
 if(ref)pending=ref.people.map(spin)
}
for(const seed of numbers.map(Number)){
 assert.ok([83167,2201,2202,2203,2204,2205].includes(seed)||seed>=9877000&&seed<=9877011)
 const f=reference(seed)
 if(mode==='flip')f.homeDirection=-1
 if(mode==='swap')[f.teams[0].plan,f.teams[1].plan]=[f.teams[1].plan,f.teams[0].plan]
 const q=kind==='pilot'?'pilot':kind
 const file=data+'motor-edge-'+q+'-'+mode+'-'+seed+'.json'
 assert.ok(!existsSync(file))
 options={head,program,seed,mode,filtered:0,verified:0,rows:[]}
 screen=[];pending=null;current=-1
 const digest=createHash('sha256')
 const start=performance.now()
 for(const obj of match(f,{seconds:60})){
    digest.update(JSON.stringify(obj))
    const v=obj.frame
    assert.equal(v.tick,++current)
    if(pending){
      assert.deepEqual(v.players.map(spin),pending)
      pending=null;options.verified++
    }
 }
 assert.equal(current,1200)
 assert.equal(pending,null)
 options.stamp=digest.digest('hex')
 if(kind==='fork'||kind==='repeat'){
    const a=JSON.parse(readFileSync(data+'motor-edge-control-'+mode+'-'+seed+'.json'))
    assert.equal(a.head,head);assert.equal(a.stamp,options.stamp)
 }
 if(kind==='repeat'){
    const original=JSON.parse(readFileSync(data+'motor-edge-fork-'+mode+'-'+seed+'.json'))
    assert.deepEqual(options,original)
 }
 console.log(seed,mode,options.rows.length,options.verified,options.largest?.shift,options.largest?.tick,options.filtered,Math.round(performance.now()-start))
 if(kind!=='pilot'&&kind!=='repeat')writeFileSync(file,JSON.stringify(options)+'\n',{flag:'wx'})
}

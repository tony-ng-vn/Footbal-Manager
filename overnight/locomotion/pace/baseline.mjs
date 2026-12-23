import assert from 'node:assert/strict'
const root=process.cwd()+'/'
const {dampedTurn}=await import(root+'src/small-match/movement.ts')
const {receive}=await import(root+'research/phase1/locomotion/drills.ts')
const {match,reference}=await import(root+'src/eleven/match.ts')
const {reversal}=await import(root+'research/phase1/locomotion/passage.ts')
const {createHash}=await import('node:crypto')
const sha=()=>createHash('sha256')
const pick=x=>x.pressed&&x.cue===24&&x.offset===0
const tests=[undefined,dampedTurn].map(t=>receive(t,-1,5.3))
const focus=tests.map(r=>r.find(pick))
assert(focus[0].received&&!focus[1].received)
const stock=[]
for(const seed of [83167,2201]){
 const end=seed===83167?220:540,cut=seed===83167?95:460,id=seed===83167?'away-6':'home-6'
 let view; const prefix=sha(),frames=[],events=[]
 for(const {frame:f,events:batch} of match(reference(seed),{seconds:end/20,observe(v){if(v.self.id===id&&v.tick===cut)view=sha().update(JSON.stringify(v)).digest('hex')}})){
   if(f.tick<cut)prefix.update(JSON.stringify([f,batch]))
   if(f.tick===cut)prefix.update(JSON.stringify([f.players,f.ball,f.boots,f.restart,batch]))
   frames.push(f);events.push(...batch)
 }
 const sig=prefix.digest('hex')
 const touch=events.find(e=>e.time>=cut/20&&['touch','strike'].includes(e.kind))
 const turn=seed===83167?reversal(frames,'home-2',180):undefined
 const loss=events.find(e=>e.kind==='control'&&e.player==='away-7'&&e.time>23)
 if(seed===2201){
  assert.equal(sig,'495b75f92bc2b3a497bfdeb3c53cbdb483f6c80480fd9aa043fd3eae25cca673')
  assert.equal(view,'9e3b2637f541256fb7c00d4716faa90826ee1d4ca34304e5fdc38455ba2405ef')
  assert.equal(loss.time,23.983333333333334)
 }else assert.equal(touch.time,6.051450895618469)
 stock.push({seed,cut,id,end,prefix:sig,view,touch,turn,loss})
}
console.log(JSON.stringify({version:process.version,focus,received:tests.map(r=>r.filter(x=>x.received).length),stock},null,2))

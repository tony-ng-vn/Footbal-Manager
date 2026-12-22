// Diagnostic selection after measurement. One actual path per decision, no resampling.
import {source,dir,proof,store,capture} from './record.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {execute,describe}=await source('trial')
const {variants,reserve}=await source('policy')
const {transport}=await source('transport')
const list={
 examples:[
  ['round10-axis','reference','Right Left','original'],
  ['round10-axis','cross','Right','clock reserve'],
  ['round10-axis','inside','Right','guard reserve'],
  ['round10-axis','atMark','Right',''],
  ['round10-axis','angle0speed3.2','Right','reserve'],
  ['vision','cross','Right','reserve earlyDrop lateDark'],
  ['match-trial','trackedRelease','Right','reserve']
 ],
 second:[
  ['phase2.7','phase22','Right Left','clock'],
  ['nearby','distance0.01','Right','clock'],
  ['slow2.2','9883101','Right','clock']
 ],
 fresh:[
  ['cross','9883509','Right','reserve guard'],
  ['cross','9883517','Right','clock reserve'],
  ['cross','9883521','Right','clock reserve'],
  ['follow','9883618','Right','clock reserve'],
  ['slowFollow','9883618','Right','reserve'],
  ['unseen','9883715','Right','clock reserve'],
  ['unseen','9883725','Right','clock'],
  ['unseen','9883731','Right','reserve']
 ],
}
const folders=new Map(),manifest=[]
let steps=0,contacts=0,rejected=0,frames=0
for(const [bundle,picks] of Object.entries(list)){
 const output=[]
 for(const [group,key,sides,arms] of picks)for(const side of sides.split(' ')){
  if(!folders.has(group))folders.set(group,gunzipSync(readFileSync(dir+'/'+group+'.jsonl.gz')).toString().trim().split('\n').map(x=>JSON.parse(x)))
  const row=folders.get(group).find(r=>r.key===key&&r.side===side)
  const {input}=row
  const records=execute(input,variants('selected'))
  for(const arm of ['stride',...arms.split(' ').filter(Boolean)]){
   const name=[group,key,side,arm].join('/')
   const r=records[arm]??transport(input,reserve,arm)
   const q=describe(r,records.stride)
   assert.ok(JSON.stringify(q)===JSON.stringify(row.results[arm]),'raw row or trajectory mismatch '+name)
   const p=proof(r,q)
   const clip=capture(name,input,arm,r,q,p)
   assert.equal(clip.players[0].config.id,q.player)
   output.push(clip)
   manifest.push({bundle,line:output.length,name,path:q.path,launch:q.launched?q.exit.time:null,events:p.events,stop:q.check.cutoff,
    elapsed:q.elapsed,forward:q.forward,next:q.next,cause:q.cause,minGapMm:q.check.nearest.gapMm,skinMm:q.check.skinMm})
   steps+=p.steps;contacts+=p.events.length;frames+=clip.frames.length;rejected+=p.rejected.length
  }
 }
 store('replay/'+bundle+'.jsonl.gz',output)
 console.log(bundle,output.length,'recordings')
}
store('replay/index.json',{steps,frames,contacts,rejected,manifest})
console.log(manifest.length,'recordings, all decisions, results, prior trajectory hashes and split states verified.',{steps,frames,contacts,rejected})

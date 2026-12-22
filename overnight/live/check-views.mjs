import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const use=name=>import(process.cwd()+'/research/phase1/'+name+'.mjs')
const {settings,simulate,play,compare,original}=await use('live/lab')
const {frozen}=await use('duel/archive')
const {sha,stock}=await use('live/reference')
const {playback}=await use('live/guard')
const {readings,outcome,comparison,details,cues,shoe,tab}=await use('live/readings')
const {auditCast}=await use('duel/surface')
const {seek}=await use('encounter/seek')
const {L,E}=process.env
const rig=auditCast()
const probes=JSON.parse(readFileSync(L+'/evidence/corrected/probe.json'))
const before=JSON.parse(readFileSync(L+'/evidence/probe.json'))
const diff=probes.filter((p,i)=>p.hash!==before[i].hash)
console.log('Changed input hashes',diff.map(p=>p.input))
assert.ok(diff.every(p=>p.input.phase))
for(const [i,p] of probes.entries()) assert.deepEqual(p.raw,before[i].raw)
const archive=frozen(E,'held-out.jsonl.gz')
const half=simulate(settings({phase:.5}))
const old=archive['9868503-Right-opposite']
console.log('Half phase',half.players[1].config.phase,old.players[1].config.phase)
console.log('Half identical contacts and entire frame stream:',sha(half.hits)===sha(old.hits),sha(half.frames)===sha(old.frames))
let same=0,missing=[],valid=0,limited=0
let count=0
const controls=new Map()
for(const {input,hash} of probes) {
 const {seed,side}={...original,...input}
 const key=seed+'/'+side
 if(!controls.has(key)) controls.set(key,play(settings({seed,side})))
 const base=controls.get(key)
 const outside=input.mm< -300
 if(outside) assert.throws(()=>settings(input))
 const raw=outside?stock(input):simulate(settings(input))
 if(sha(raw)===hash) same++
 else missing.push(input)
 const clip=outside?playback(raw):play(settings(input))
 const values={clip,readings:readings(clip,rig)}
 const html=details(values,compare(base,clip))
 const summary=[tab(clip),...outcome(clip),shoe(values),comparison(base,clip)]
 for(const link of html.matchAll(/data-t="([^"]+)"/g)){seek(clip,Number(link[1]));count++}
 for(const cue of cues(clip)) {seek(clip,cue.time);count++}
 assert.doesNotMatch(html+summary.join(' '),/undefined|NaN|Infinity/)
 if(clip.fault) {
  limited++
  assert.doesNotMatch(summary.join(' '),/touches first|first at/)
 }else valid++
 if(!input.seed || [9868816,9882001,9882003].includes(input.seed)) console.log(JSON.stringify(input),summary.join(' / '))
}
console.log({same,missing,valid,limited,count})
assert.equal(missing.length,0)

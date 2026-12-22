// Recheck the closest opponent on the baseline film from a fresh opening.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {pathToFileURL,fileURLToPath} from 'node:url'
const {match,reference}=await import(pathToFileURL(process.cwd()+'/src/eleven/match.ts'))
const d=fileURLToPath(new URL('.',import.meta.url)),dest=d+'space-episode.json'
assert(!existsSync(dest))
const film=JSON.parse(readFileSync(d+'../validation/witnesses.json')).find(v=>v.seed===2201).receptions.first
const cue=JSON.parse(gunzipSync(readFileSync(d+'run-cues2201.json.gz'))).reads.find(r=>r.release===film.pass.time)
const receiver=cue.actor,release=cue.release,other=film.opponent.id
assert.equal(receiver,'away-6')
assert.equal(other,'home-10')
assert.equal(release,4.715341770497051)
const frames=[],log=[]
for(const z of match(reference(2201),{seconds:12})) {
 log.push(...z.events)
 const f=z.frame
 if(f.tick<cue.k-8||f.tick>cue.e+20)continue
 const p=f.players.find(x=>x.id===receiver)
 const foes=f.players.filter(x=>x.team!==p.team).map(x=>({id:x.id,d:Math.hypot(x.x-p.x,x.y-p.y),x:x.x,y:x.y})).sort((x,y)=>x.d-y.d)
 const m=foes.find(x=>x.id===other)
 assert.equal(foes.length,11)
 if(f.tick<=cue.e)assert.deepEqual([p.x,p.y],cue.route[f.tick-cue.k+8].slice(2,4))
 frames.push({k:f.tick,t:f.tick/20,q:[p.x,p.y],r:[m.x,m.y],b:[f.ball.x,f.ball.y],nearest:foes[0].id,near:foes[0].d,gap:m.d})
}
const expected=JSON.parse(readFileSync(d+'space-2201.json')).rows[0]
const at=k=>frames.find(f=>f.k===k)
const gap=at(cue.k).near
assert.ok(Math.abs(expected.d-gap)<1e-9)
assert.ok(Math.abs(film.opponent.now-at(cue.e).gap)<1e-9)
assert.ok(Math.abs(film.opponent.earlier-at(cue.e-10).gap)<1e-9)
assert.ok(log.some(e=>e.player===cue.passer&&e.time===cue.release&&e.kind==='strike'))
assert.ok(log.some(e=>e.player===cue.actor&&e.time===cue.time&&e.kind==='touch'))
console.log('gap',gap,at(cue.k).nearest,'tracked at origin',at(cue.k).gap,'before receipt',at(cue.e-10).gap,at(cue.e).gap)
writeFileSync(dest,JSON.stringify({receiver,release,firstTouch:cue.time,start:cue.start,end:cue.end,other,gap,frames})+'\n',{flag:'wx'})

// Read the frozen experiment as evidence. Only the original incident enters the figure.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
export const sha = data => createHash('sha256').update(data).digest('hex')
export const local = path => import(pathToFileURL(resolve(path)))
export const xyz = p => [p.x,p.y,p.z]
export const mm = x => Number((x*1000).toFixed(6))
export const subtract = (a,b) => a.map((v,i) => v-b[i])
export const length = v => Math.hypot(...v)
export const check = (actual, expected, tol=1e-10) =>
  assert(Math.abs(actual-expected)<=tol, 'Measured '+actual+', expected '+expected+' within '+tol)
export const files = {
  'original.json.gz':'948fa7dbb2b80e9fc8f02af07b54ea47eb29365369d99974d790939152d99bd8',
  'receipt-2201.json.gz':'887220172aec2b4afa150e47cc6a4f44f926466cb49262ddccd655b3041ab0eb',
  'transfer.patch':'3558b872a556a585ef0950982725fa45eb77d648d4d45b7a10b0aa51f20487a8',
  'freeze.json':'3864ccafc32aac3396438175e3749ff2d4b71b83c6d6ad52ae92a98c9db52d0f',
  'witness.json':'26cfa6c27d5e7317c5d7e17727a97d811bde4ee59e8f8697186f2cf714cdae42',
  'trial9.json':'345010d1ecf56e341184af6cea655d5ef24a6430a15265fc41e0e3b82e551f82',
  'later/replays/focal.json':'25119df5505114bcacbc1b8635cbe8410c424727b2735da8b1406195ff3edac5',
  'later/witness.json':'0473d0669c675b5cbfde13bcc0c787f0958458d389c7d493f20ce9d616a5957e'
}
export function verify(name, data) {
  assert.equal(sha(data),files[name],'Changed evidence in '+name)
  return data
}
const flat = b => [b.position,b.velocity,b.spin].flatMap(xyz)
export function inputs() {
  const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim()
  assert.equal(git('rev-parse','HEAD'),base)
  assert.equal(git('diff','--name-only',base,'--','src','public/motion','research/contact'),'')
  const bytes = {}
  for (const name in files)
    bytes[name] = verify(name,readFileSync(resolve(process.env.TRANSFER_DIR,name)))
  const parse = name => JSON.parse(bytes[name])
  const freeze = parse('freeze.json')
  assert.equal(freeze.base,base)
  assert.equal(sha(readFileSync('public/motion/actions.bin')),freeze.inputs['actions.bin'])
  const witness = parse('witness.json')
  const trial = parse('trial9.json')
  const focal = parse('later/replays/focal.json')
  const later = parse('later/witness.json')
  assert.equal(focal.specification.base,base)
  assert.equal(focal.source.receipt,files['receipt-2201.json.gz'])
  assert.equal(later.specification.base,base)
  const row = focal.rows.find(p=>p.seed===2201 && p.actor==='away-6')
  const segment = later.passages.find(p=>p.seed===row.seed && p.old===row.old)
  assert.equal(row.old,6.050787320338174)
  assert.equal(segment.passer,'away-11')
  assert.equal(segment.actor,row.actor)
  assert.equal(segment.strict.time,row.release)
  assert.equal(segment.strict.outcome,'limb')
  const fixed = segment.fixedActor
  assert.equal(fixed.material.outcome,'body')
  assert.deepEqual(fixed.material.first.swatches,['socks'])
  assert.equal(fixed.end.time,fixed.material.first.time)
  const w = witness.impacts.find(p=>p.time===row.old)
  assert.deepEqual([w.player,w.kind,w.command.action,w.command.swing],['away-6','touch','receive',0])
  assert.deepEqual([w.k,w.fraction],row.stockStep)
  assert.equal(row.old,(w.k+w.fraction)/120)
  assert.deepEqual([fixed.cut.time,fixed.cut.k,fixed.cut.f],[row.old,...row.stockStep])
  assert.deepEqual(flat(w.incident),row.incident)
  assert.deepEqual(fixed.cut.ball,row.incident)
  assert.deepEqual(fixed.cut.owner.slice(0,3),[w.player,w.root.x,w.root.y])
  const {input,sha256}=JSON.parse(gunzipSync(bytes['receipt-2201.json.gz']))
  assert.equal(sha(JSON.stringify(input)),sha256)
  assert.equal(input.base,base)
  assert.equal(input.seed,row.seed)
  const h = input.impacts.find(v=>v.k===w.k && v.fraction===w.fraction)
  assert.equal(input.roster[h.index].id,w.player)
  assert.deepEqual(flat(h.incident),row.incident)
  assert.equal(h.group,1)
  return {bytes,freeze,witness,trial,w,h,fixed,row,input}
}

export async function measure(data) {
  const {input,w,h,fixed,row}=data
  const {RADIUS,DT}=await local('src/physics/types.ts')
  const {contactDistance,bootRadius}=await local('src/small-match/model.ts')
  const {bootHeight}=await local('src/small-match/ankle.ts')
  const {advance}=await local('src/small-match/turf.ts')
  assert.equal(input.radius,RADIUS)
  assert.equal(input.dt,DT)
  const ball=xyz(w.ball), markerRadius=.055
  check(ball[2],w.incident.position.z+RADIUS)
  const {k,fraction:f}=h
  const proxy=['x','y'].map(key=>h.a[key]+f*(h.b[key]-h.a[key]))
  assert.deepEqual(proxy,[w.proxy.x,w.proxy.y])
  const d=length(subtract(ball.slice(0,2),proxy))
  check(d-contactDistance,w.proxy.gap)
  const closing=['x','y'].reduce((n,key)=>n+h.normal[key]*(h.foot[key]-w.incident.velocity[key]),0)
  assert(w.incident.position.z<=bootHeight && closing>1e-6)
  const start=input.ball[k]
  const vec=i=>({x:start[i],y:start[i+1],z:start[i+2]})
  const free={position:vec(0),velocity:vec(3),spin:vec(6)}
  advance(free,{surface:'dry',wind:{x:0,y:0,z:0}},DT)
  const chord=xyz(free.position).slice(0,2).map((x,i)=>start[i]+f*(x-start[i]))
  check(length(subtract(chord,proxy)),contactDistance)
  const markers=w.markers.map(m=>{
    const foot=fixed.cut.owner[m.side==='Left'?9:10]
    const i=m.part==='heel'?0:3
    const point=foot.slice(i,i+3)
    assert.deepEqual(point,xyz(m.marker))
    const gap=length(subtract(ball,point))-markerRadius-RADIUS
    check(gap,m.gap)
    return {side:m.side,part:m.part,point,gapMm:mm(gap)}
  }).sort((a,b)=>a.gapMm-b.gapMm)
  const hit=data.trial.find(p=>p.time===w.time)
  assert.equal(markers[0].gapMm,mm(hit.unassisted.marker.gap))
  return {seed:row.seed,player:w.player,release:row.release,time:row.old,step:k,fraction:f,tick:w.tick,
    receiveSwing:w.command.swing,ball,ballRadius:RADIUS,proxyXY:proxy,proxyRadius:bootRadius,
    sweptDistanceMm:mm(length(subtract(chord,proxy))),incidentDistanceMm:mm(d),
    incidentProxyGapMm:mm(d-contactDistance),closing,ballBottom:w.incident.position.z,
    heightLimit:bootHeight,markerRadius,markers,roundingToStepStartMovesBallMm:mm(length(subtract(ball.slice(0,2),start)))}
}
if (import.meta.main) console.log(JSON.stringify(await measure(inputs()),null,2))

// Independent Node control probe for the saved HTML. Use the source app and
// both real Three.js poses, never load screen.mjs or create a graphics context.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const dir = new URL('./',import.meta.url)
const file = new URL('Support study.html',dir)
const html = readFileSync(file,'utf8')
const tags = html.split('<script id="trace"')[0]
const routes = JSON.parse(readFileSync(new URL('events.json',dir))).routes
const root = pathToFileURL(resolve('.')+'/')
const source = path=>new URL(path,root).href
const lab = name=>source('research/phase1/skinned/'+name+'.mjs')
const stance = name=>source('research/phase1/stance/'+name+'.mjs')
const { player } = await import(stance('display'))
const { cameraFor } = await import(stance('lens'))
const { modelForAudit, bootIndices } = await import(lab('mesh'))
const { surfaceGap } = await import(lab('audit'))
const { parseMovements } = await import(source('src/body/movement.ts'))
const stats = { source:'Node control objects and headless Three. No browser, pixels or GPU.',loads:0,
  poses:0,routes:0,rehydrated:0,frameActions:0,stepError:0,gapErrorMm:0,centreErrorMm:0 }
let output,replace,frame,loadDone,loadFail
const app = lab('app')
registerHooks({resolve(id,context,next) {
  if (context.parentURL?.startsWith(app+'?')) {
    if (id==='./screen.mjs') return {url:'data:text/javascript,export const screen=globalThis.noGraphics',shortCircuit:true}
    if (id==='./replay.mjs' || id==='./details.mjs') return {url:stance('display'),shortCircuit:true}
  }
  const selected = next(id,context)
  assert.notEqual(selected.url,lab('screen'))
  return selected
}})
globalThis.noGraphics = async (_unused,bytes)=>{
  const model = modelForAudit(), pose = player(model,parseMovements(bytes))
  return ({run,step,side,view,panels,markers})=>{
    const f = pose(run,step), poses = panels.map(p=>p.sample(step))
    const cam = cameraFor(view,side,1.6/panels.length,f,poses.map(p=>p.position))
    assert.ok(cam.matrixWorld.elements.every(Number.isFinite))
    output = { run,step,side,view,panels,markers,model,poses }
    stats.poses++
    return {frame:f,poses}
  }
}
function widget(id) {
  return {id,options:[],dataset:{},style:{},attributes:{},value:'',textContent:'',hidden:false,
    setAttribute(k,v){this.attributes[k]=v},addEventListener(){},scrollIntoView(){},querySelector(q){assert.equal(q,'.grow'); return {style:{}}},
    get selectedOptions(){return this.options.filter(o=>o.value===this.value)}}
}
let controls
const get = id=>{ assert.ok(controls.has(id),'Missing '+id); return controls.get(id) }
const click = id=>get(id).onclick()
const set = (id,value)=>{
  const select = get(id)
  assert.ok(select.options.some(o=>o.value===value))
  select.value=value
  select.onchange()
}
function prepare(href) {
  const elements = [...tags.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)]
  controls=new Map(elements.map(([tag,id])=>[id,{...widget(id),hidden:/\shidden/.test(tag)}]))
  for (const [,id,body] of tags.matchAll(/<select id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
    const select = widget(id)
    select.options = [...body.matchAll(/<option value="([^"]+)"([^>]*)>([^<]*)<\/option>/g)]
      .map(([,value,attrs,textContent])=>({value,textContent,selected:attrs.includes('selected')}))
    select.value=(select.options.find(o=>o.selected) || select.options[0]).value
    controls.set(id,select)
  }
  for (const id of ['trace','motion','readings']) {
    const tag=html.split('<script id="'+id+'"')[1].split('</script>')[0]
    controls.set(id,{textContent:tag.slice(tag.indexOf('>')+1)})
  }
  const uri=new URL(href)
  uri.replace=target=>{replace=target}
  globalThis.location=uri
  globalThis.history={replaceState(_d,_s,h){uri.hash=h}}
  globalThis.window={scrollTo(){}}
  globalThis.document={body:{dataset:{}},getElementById:get,addEventListener(){}}
  globalThis.ResizeObserver=class { observe() {loadDone()} }
  globalThis.requestAnimationFrame=f=>{frame=f;return 1}
  globalThis.cancelAnimationFrame=()=>{frame=null}
  Object.defineProperty(get('status'),'textContent',{set(msg){loadFail(Error(msg))}})
}
async function start(href) {
  const waiting=Promise.withResolvers()
  loadDone=waiting.resolve
  loadFail=waiting.reject
  prepare(href)
  await import(app+'?probe='+ ++stats.loads)
  await waiting.promise
  assert.equal(get('lab').dataset.state,'paused')
  assert.match(get('warning').textContent,/130 m\/s\^2/)
}
function check(e) {
  assert.equal(output.side,e.side)
  assert.equal(get('rig').value,e.mode)
  assert.equal(output.step,e.step)
  assert.equal(output.panels.length,1)
  const model=output.model, centre=output.poses[0].position
  const gap=surfaceGap(model.mesh,bootIndices(model.mesh,e.physicalSide),centre).gapMm
  stats.gapErrorMm=Math.max(stats.gapErrorMm,Math.abs(gap-e.bootOnBallMm))
  stats.centreErrorMm=Math.max(stats.centreErrorMm,1000*Math.hypot(...centre.toArray().map((v,i)=>v-e.centre[i])))
  stats.stepError=Math.max(stats.stepError,Math.abs(Number(get('seek').value)-e.step))
  assert.ok(stats.gapErrorMm<1e-7 && stats.centreErrorMm<1e-7 && stats.stepError===0)
  assert.doesNotMatch(get('cards').innerHTML,/NaN|undefined/)
  if (e.name==='otherLane') assert.match(get('label-b').textContent,e.mode==='original'?/overlap/:/clear/)
}
function canonical(href) {
  const u=new URL(href), hash=new URLSearchParams(u.hash.slice(1))
  hash.sort()
  u.hash=hash.toString()
  return u.href
}
await start(file.href)
assert.equal(output.view,'rear')
assert.equal(output.panels.length,2)
assert.equal(get('delivery').value,'otherLane')
assert.equal(output.step,routes.find(e=>e.name==='reference').step)
click('inspect')
assert.match(get('live').textContent,/Gait/)
click('close')
click('markers')
assert.ok(output.markers)
click('cinema')
assert.equal(document.body.dataset.mode,'film')
assert.equal(output.markers,false)
click('cinema')
click('markers')
const now=performance.now.bind(performance)
performance.now=()=>500
for (const speed of ['1','0.25','0.125','0.5']) {
  set('speed',speed)
  click('replay')
  assert.equal(output.step,0)
  frame(600)
  assert.ok(Math.abs(output.step-12*Number(speed))<1e-10)
  click('play')
  assert.equal(frame,null)
  stats.frameActions++
}
performance.now=now
for (const mode of ['stride','original']) {
  for (const e of routes.filter(e=>e.mode===mode)) {
    click(e.side.toLowerCase())
    const primary=e.name==='reference'
    set('layout',primary?'a':'b')
    set('camera',e.name==='otherLane'?'rear':'boots')
    if (!primary) set('delivery',e.name)
    if (e.name==='near' && e.fraction===0) click('repeat')
    else click(primary?'strike':'other')
    check(e)
    click('back')
    assert.equal(output.step,Math.ceil(e.step)-1)
    click('step')
    assert.equal(output.step,Math.ceil(e.step))
    const seek=get('seek')
    seek.value=String(e.step)
    seek.oninput()
    seek.onchange()
    check(e)
    stats.routes++
  }
  for (const side of ['Right','Left']) {
    const entry=m=>routes.find(e=>e.side===side && e.mode===m && e.name==='otherLane')
    const e=entry(mode)
    await start(file.href+e.suffix)
    check(e)
    const next=entry(mode==='original'?'stride':'original')
    set('rig',next.mode)
    assert.equal(canonical(replace),canonical(file.href+next.suffix))
    await start(replace)
    check(next)
    stats.rehydrated++
    if (side==='Right') await start(file.href+e.suffix)
  }
}
assert.equal(stats.routes,28)
// Local origins may reject fragment history updates. A real reload from a
// stale address cannot know about an unsaved scrub. The explicit pose
// selector must still carry all current values when changing support.
await start(file.href)
const savedHash=location.hash
let rejected=0
globalThis.history.replaceState=()=>{rejected++;throw Error('History unavailable')}
click('left')
set('layout','b')
set('delivery','otherLane')
click('step')
click('other')
assert.ok(rejected>0)
assert.equal(location.hash,savedHash)
set('rig','original')
const expected=routes.find(e=>e.side==='Left' && e.mode==='original' && e.name==='otherLane')
assert.equal(canonical(replace),canonical(file.href+expected.suffix))
await start(replace)
check(expected)
stats.rejectedHistoryUpdates=rejected
stats.explicitSelectorRecovered=true
click('step')
const seek=get('seek')
seek.value=String(expected.step)
seek.oninput()
seek.onchange()
const direct=location.href
await start(direct)
check(expected)
stats.scrubReloadRecovered=true
console.log(JSON.stringify(stats))

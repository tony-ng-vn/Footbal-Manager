import { drawPossession } from './possession-canvas.ts'
import { completeBatches, showMath, type Batch } from './update-view.ts'
import { fit, type Update } from './browser-fit.ts'
import samples from './browser-samples.ts'
import { passStart, passOptions } from './pass-scenarios.ts'
import { recordPossession, possession, type Sample } from './possession.ts'
import { passInput, predict, reflect, choose, timings, type Network } from './pass-model.ts'
import { Playback } from './playback.ts'
import { feedDelayed, pollTraining } from './training-poll.ts'
import { bestEpoch, trainingCurve } from './training-curve.ts'

const el=(id:string)=>document.getElementById(id)!
const source=el('source') as HTMLSelectElement
const cloud=location.protocol!=='file:' && new URLSearchParams(location.search).get('cloud')==='1'
source.value=cloud?'cloud':'local'
source.hidden=location.protocol==='file:'
source.onchange=()=>location.search=source.value==='cloud'?'?cloud=1':''
el('again').onclick=()=>location.reload()
el('again').hidden=el('pause').hidden=cloud
let paused=!cloud && el('pause').hasAttribute('data-paused')
el('pause').removeAttribute('data-paused')
let waitingForResume=false
let inspecting=false
let done=false
let model:Network|undefined
let epoch=0
let rates:number[]=[]
let curve:ReturnType<typeof trainingCurve>
let best=0, tied=false
const state=(s:string)=>el('state').textContent=s
const playbackState=()=>state(paused?'PAUSED':inspecting?'REVIEW':done?'FINISHED':model?'LIVE':'SAMPLING')
el('pause').onclick=()=>{
  paused=!paused
  el('pause').textContent=paused?'▶':'II'
  el('pause').setAttribute('aria-label',paused?'Resume training':'Pause training')
  playbackState()
  field.schedule()
  // Only wake a callback that already came due. Leave pending batches and timers alone.
  if(!paused && waitingForResume){
    waitingForResume=false
    window.setTimeout(train,0)
  }
}

function update(data:{weights:Network,epoch:number,bce:number,reception:number},total=60){
  model=data.weights
  epoch=data.epoch
  done=epoch===total
  playbackState()
  el('epoch').textContent=epoch+' / '+total
  el('rate').textContent=(data.reception*100).toFixed(1)+'%'
  el('loss').textContent=data.bce.toFixed(3)
  el('progress').firstElementChild!.setAttribute('style','width:'+100*epoch/total+'%')
  const floor=Math.min(.72,curve.min)-.01
  const ctx=(el('curve') as HTMLCanvasElement).getContext('2d')!
  ctx.clearRect(0,0,640,120)
  ctx.beginPath()
  for(const i of curve.points(epoch)) ctx.lineTo(10+620*i/total,110-100*(rates[i]-floor)/(1-floor))
  ctx.strokeStyle='#caff83'
  ctx.lineWidth=5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(10+620*epoch/total,110-100*(data.reception-floor)/(1-floor),8,0,Math.PI*2)
  ctx.fillStyle='#caff83'
  ctx.fill()
}

type Snapshot={weights:Network,epoch:number,bce:number,reception:number,hits:string, decisions?:string}
let snapshots:Snapshot[]=[]
let before=false, totalEpochs=60
let group:'wins'|'losses'|'same'='same'
let caseIndex=0, playSeed=12690
function prepareHistory(){
  curve=trainingCurve(rates.length,620,i=>rates[i])
  if(snapshots.length) ({best,tied}=bestEpoch(snapshots,0))
}
const slider=el('epochs') as HTMLInputElement
const btn=(id:string)=>el(id) as HTMLButtonElement

const batchView=el('batchView') as HTMLDetailsElement
const batchSlider=el('batch') as HTMLInputElement
const mathView=el('mathView') as HTMLDetailsElement
let download:AbortController|undefined
// The trainer publishes each epoch once per run. Appends preserve both
// checkpoints used by the math, but a full history replacement can change them.
type Details={id:string,previous:Snapshot,checkpoint:Snapshot,batches:Batch[],lr:number,counts:number[],bytes:number}
let recent:Details[]=[]
let active:Details|undefined
const percent=(p:number)=>Number((p*100).toFixed(3))+'%'
const hits=(s:string)=>s.split('1').length-1
function closeBatch(){
  download?.abort()
  active=undefined
  // Keep large responses only for a direct reopen, never as a second epoch.
  recent=recent.filter(entry=>entry.bytes<=1024*1024)
  for(const id of ['row','unit','parameter']) el(id).onchange=null
  batchView.open=false
}
function stepTo(i:number){
  if(!active) return
  batchSlider.value=String(i)
  group='same'
  before=false
  review(slider.valueAsNumber)
}
batchSlider.oninput=()=>stepTo(batchSlider.valueAsNumber)
el('less').onclick=()=>stepTo(batchSlider.valueAsNumber-1)
el('more').onclick=()=>stepTo(batchSlider.valueAsNumber+1)
mathView.ontoggle=()=>{if(active) review(slider.valueAsNumber)}
batchView.ontoggle=async()=>{
  download?.abort()
  const id=runId, n=slider.valueAsNumber
  if(!batchView.open){
    active=undefined
    if(inspecting) review(n)
    return
  }
  inspecting=true
  state('REVIEW')
  download=new AbortController()
  const {signal}=download
  try{
    const checkpoint=snapshots[n], previous=snapshots[n-1]
    let saved=recent.find(entry=>entry.id===id && entry.checkpoint===checkpoint && entry.previous===previous)
    if(!saved){
      el('stepLabel').textContent='Loading…'
      batchSlider.disabled=btn('less').disabled=btn('more').disabled=mathView.hidden=true
      el('stepsCurve').style.visibility='hidden'
      const {readUpdate}=await import('./training-history.ts')
      const {data,bytes}=await readUpdate(n,signal,batchView)
      if(signal.aborted || !batchView.open) return
      if(!id || data?.id!==id || checkpoint?.epoch!==n || (data.epoch!==undefined && data.epoch!==n) ||
        !Number.isFinite(data.lr) || data.lr<=0 || !completeBatches(data.batches,checkpoint)) throw Error()
      // Index zero is the starting checkpoint, followed by one total per update.
      const counts=[hits(previous.hits),...data.batches.map((b:Batch)=>hits(b.hits))]
      saved={id,previous,checkpoint,bytes,batches:data.batches,lr:data.lr,counts}
    }
    recent=[saved,...recent.filter(entry=>entry!==saved)].slice(0,2)
    active=saved
    batchSlider.max=String(saved.batches.length)
    stepTo(1)
    batchSlider.disabled=mathView.hidden=false
    el('stepsCurve').style.visibility=''
  }catch{
    if(signal.aborted || !batchView.open) return
    active=undefined
    el('stepLabel').textContent='Update details unavailable'
  }
}
function plotSteps(counts:number[],i:number){
  const c=(el('stepsCurve') as HTMLCanvasElement).getContext('2d')!
  const lo=Math.min(...counts), hi=Math.max(...counts)
  const x=(j:number)=>10+1030*j/(counts.length-1)
  const y=(j:number)=>68-(counts[j]-lo)*56/(hi-lo||1)
  c.clearRect(0,0,1050,80)
  c.beginPath()
  counts.forEach((_,j)=>c.lineTo(x(j),y(j)))
  c.strokeStyle='#caff83'
  c.lineWidth=3
  c.stroke()
  c.beginPath()
  c.arc(x(i),y(i),7,0,Math.PI*2)
  c.fillStyle='white'
  c.fill()
}

function review(n:number,restart=true){
  const checkpoint=snapshots[n]
  if(!checkpoint) return
  const i=batchSlider.valueAsNumber
  const batches=active?.batches??[]
  const batch=batches[i-1]
  const counts=batch && active?.counts
  const now=batch??checkpoint
  const prev=batch && i>1?batches[i-2]:snapshots[n-1]??checkpoint
  el('explain').hidden=!cloud || !n
  if(counts){
    el('stepLabel').textContent='Update '+i+' of '+batches.length
    btn('less').disabled=i===1
    btn('more').disabled=i===batches.length
    plotSteps(counts,i)
  }
  const changes:{wins:number[],losses:number[]}={wins:[],losses:[]}
  for(let i=0;i<now.hits.length;i++){
    if(now.hits[i]!==prev.hits[i]) changes[now.hits[i]==='1'?'wins':'losses'].push(12000+i)
  }
  const gained=changes.wins.length, lost=changes.losses.length
  slider.max=String(snapshots.length-1)
  slider.value=String(n)
  el('review').hidden=false
  el('pair').textContent=n?'Epoch '+(n-1)+' → '+n:'Untrained'
  btn('back').disabled=n===0
  btn('forward').disabled=n===snapshots.length-1
  el('wins').textContent='+'+gained+' gained'
  el('losses').textContent='−'+lost+' lost'
  btn('wins').disabled=!gained
  btn('losses').disabled=!lost
  const diff=gained-lost
  const previousHits=counts?.[i-1]??hits(prev.hits), currentHits=counts?.[i]??hits(now.hits)
  el('net').textContent=previousHits+' → '+currentHits+' completed out of '+now.hits.length+' ('+(diff>0?'+':'')+diff+')'
  if(group!=='same' && !changes[group].length) group='same'
  el('cases').hidden=group==='same'
  if(group==='same'){
    playSeed=cloud?12690:12000
    before=false
  }else{
    const list=changes[group]
    caseIndex%=list.length
    playSeed=list[caseIndex]
    el('which').textContent=(caseIndex+1)+' / '+list.length
  }
  for(const id of ['same','wins','losses']) el(id).setAttribute('aria-pressed',String(group===id))
  el('prior').setAttribute('aria-pressed',String(before))
  el('current').setAttribute('aria-pressed',String(!before))
  const chosen=before?prev:now
  update(batch?checkpoint:before?snapshots[n-1]:checkpoint,totalEpochs)
  model=chosen.weights
  el('rate').textContent=percent((before?previousHits:currentHits)/chosen.hits.length)
  if(batch){
    el('epoch').textContent=String(n)+' · '+(before?i-1:i)+'/'+batches.length
    el('loss').textContent=batch.loss.toFixed(5)
    if(mathView.open && active) showMath(batch,prev.weights,active.lr,playSeed)
  }
  el('loss').previousElementSibling!.textContent=batch?'Training loss before update':'Validation loss'
  el('finish').textContent=rates.length===totalEpochs+1?
    'Training complete · '+totalEpochs+' epochs planned · Best '+percent(rates[best])+' at epoch '+best+(tied?' · Lower loss broke the tie':''):''
  el('prior').textContent=batch?'Before update':'Epoch '+(n-1)
  el('current').textContent=batch?'After update':'Epoch '+n
  if(batch) el('pair').textContent='Epoch '+n
  if(restart) field.replay()
}

function inspect(n:number){
  closeBatch()
  inspecting=true
  before=false
  caseIndex=0
  group='same'
  review(n)
}
slider.oninput=()=>inspect(slider.valueAsNumber)
el('back').onclick=()=>inspect(slider.valueAsNumber-1)
el('forward').onclick=()=>inspect(slider.valueAsNumber+1)
el('bestEpoch').onclick=()=>inspect(best)
el('latest').onclick=()=>{closeBatch();inspecting=false;group='same';review(snapshots.length-1)}
for(const id of ['same','wins','losses'] as const) el(id).onclick=()=>{
  inspecting=true
  group=id
  caseIndex=0
  before=false
  review(slider.valueAsNumber)
}
el('prior').onclick=()=>{before=true;review(slider.valueAsNumber)}
el('current').onclick=()=>{before=false;review(slider.valueAsNumber)}
el('another').onclick=()=>{caseIndex++;review(slider.valueAsNumber)}

function createField(){
  const tile=document.createElement('section')
  tile.innerHTML='<canvas width="1000" height="500"></canvas><span></span><i></i>'
  el('grid').append(tile)
  let paint: ReturnType<typeof drawPossession>
  const tag=tile.querySelector('span')!, result=tile.querySelector('i')!
  let run:Sample[]=[]
  const runs:Sample[][]=[]
  let restart=false, last=0
  let pending:number|undefined
  const clock=new Playback(possession,0,(_,tick)=>run[tick].frame)
  function start(){
    // Hold geometry constant to isolate what changed in the policy.
    const id=playSeed
    restart=false
    const world=passStart(id)
    const scores=predict(model!,reflect(passInput(world)))
    const action=choose(scores)
    // Comparing checkpoints can switch back and forth between actions on one play.
    if(clock.seed!==id) runs.length=0
    run=runs[action]??=recordPossession(world,passOptions(timings[action]))
    clock.restart(possession,id,run.length-1)
    clock.setPaused(false)
    paint=drawPossession(tile.querySelector('canvas')!,run)
    tag.textContent=(action?'Wait 0.35 s':'Pass now')+' · Estimated chance of a completed pass · '+percent(scores[action])
    result.hidden=true
  }
  const frozen=()=>paused && !inspecting
  function schedule(){
    if(document.hidden || (frozen() && !restart)){
      if(pending!==undefined) cancelAnimationFrame(pending)
      pending=undefined
    }else if(pending===undefined && model && (restart || !clock.paused)){
      // Time spent waiting for a play, visibility or Resume is not playback time.
      last=performance.now()
      pending=requestAnimationFrame(animate)
    }
  }
  function animate(now:number){
    pending=undefined
    if(tile.clientWidth===0) return
    if(restart) start()
    // A paused selection still needs its opening frame, then the field stays idle.
    if(frozen()) return paint(clock.interpolated())
    clock.advance(Math.max(0,Math.min(250,now-last)))
    last=now
    if(clock.paused){
      const owner=run.at(-1)!.control
      result.hidden=false
      result.textContent=owner==='home-7'?'✓ #7 received':owner==='away-3'?'#3 intercepted':owner?'Recovered':'Loose'
      result.style.color=owner==='home-7'?'#cbff80':'#fff'
    }
    paint(clock.interpolated())
    if(!clock.paused) pending=requestAnimationFrame(animate)
  }
  new ResizeObserver(schedule).observe(tile)
  document.addEventListener('visibilitychange',schedule)
  return {schedule, replay(){restart=true;schedule()}}
}

const field=createField()

const history:Update[]=[]
const trace=el('trace') as HTMLDetailsElement
const scrub=el('scrub') as HTMLInputElement
trace.hidden=cloud
if(!cloud && location.search.includes('trace')) trace.open=true
let follow=true
let curves:ReturnType<typeof traceCurves>|undefined
function traceCurves(){
  const steps=history.length
  const x=(j:number)=>10+580*j/Math.max(1,steps-1)
  const plots=Array.from(trace.querySelectorAll('canvas'),(canvas,i)=>{
    const key=(['loss','gradient','after'] as const)[i]
    const values=history.map(u=>u[key])
    const min=Math.min(...values,0),max=Math.max(...values,0)
    const y=(value:number)=>110-100*(value-min)/(max-min||1)
    const path=new Path2D()
    values.forEach((value,j)=>path.lineTo(x(j),y(value)))
    const c=canvas.getContext('2d')!
    c.strokeStyle=['#ffd24e','#83baff','#caff83'][i]
    c.lineWidth=3
    c.fillStyle='white'
    return {c,path,key,y}
  })
  return {steps,x,plots}
}
function display(index:number){
  if(!history.length || !trace.open) return
  index=Math.min(history.length-1,Math.max(0,index))
  const u=history[index]
  scrub.max=String(history.length)
  scrub.value=String(index+1)
  const f=(v:number)=>v.toFixed(5)
  el('count').textContent='Step '+u.step+' / '+history.length
  el('bce').textContent=f(u.loss)
  el('grad').textContent=f(u.gradient)
  el('weight').textContent=f(u.before)+' → '+f(u.after)
  el('sample').textContent='First of '+u.batch+'   ·   p = σ('+f(u.z)+') = '+f(u.p)+'   ·   y = '+u.y+'   ·   h = '+f(u.h)
  el('adam').textContent='Adam   ·   m̂ = '+f(u.mean)+'   ·   v̂ = '+u.square.toPrecision(4)+'   ·   Δw = '+f(u.after-u.before)
  // Local updates only append. Scrubbing moves the markers on the same curves.
  if(curves?.steps!==history.length) curves=traceCurves()
  for(const {c,path,key,y} of curves.plots){
    c.clearRect(0,0,600,120)
    c.stroke(path)
    c.beginPath()
    c.arc(curves.x(index),y(u[key]),8,0,Math.PI*2)
    c.fill()
  }
}
function selectStep(i:number){follow=false;display(i)}
scrub.oninput=()=>selectStep(scrub.valueAsNumber-1)
el('first').onclick=()=>selectStep(0)
el('minus').onclick=()=>selectStep(scrub.valueAsNumber-2)
el('plus').onclick=()=>selectStep(scrub.valueAsNumber)
el('follow').onclick=()=>{follow=true;display(history.length-1)}
trace.ontoggle=()=>{
  if(trace.open) display(follow?history.length-1:scrub.valueAsNumber-1)
  else curves=undefined
}
const local=fit(u=>history.push(u))
let firstUpdateAt=0
let sampling:MessageChannel|undefined
let runId='', historyTime=0
type Live=Pick<Snapshot,'epoch'|'weights'|'bce'|'reception'> & {id:string,total:number,rates:number[],time:number}
let lastLive:{tag:string,data:Live}|undefined
type Publication=Pick<Live,'id'|'epoch'|'time'> & {tag?:string}
const publication=({id,epoch,time}:Live):Publication=>({id,epoch,time,tag:lastLive?.tag})
const matches=(previous:Publication|undefined,data:Live)=>previous?.id===data.id &&
  previous.epoch===data.epoch && previous.time===data.time && previous.tag===lastLive?.tag
let displayedLive:Publication|undefined
function showLive(data:Live){
  // A progress-only response cannot drive the chart or the two network layers.
  const w=data.weights
  const vector=(row:number[],size:number)=>Array.isArray(row) && row.length===size && row.every(Number.isFinite)
  const matrix=(rows:number[][],size:number,width:number)=>Array.isArray(rows) && rows.length===size &&
    rows.every(row=>vector(row,width))
  const hidden=w?.b1?.length
  if(!Number.isSafeInteger(data.epoch) || data.epoch<0 || !Number.isSafeInteger(data.total) || data.total<data.epoch ||
    !vector(data.rates,data.epoch+1) || !Number.isFinite(data.bce) || !Number.isFinite(data.reception) ||
    !hidden || !vector(w.b1,hidden) || !matrix(w.w1,hidden,passInput(passStart(playSeed)).length) ||
    !vector(w.b2,timings.length) || !matrix(w.w2,timings.length,hidden)) return state('WAITING')
  rates=data.rates
  prepareHistory()
  el('review').hidden=el('explain').hidden=true
  el('finish').textContent=''
  el('loss').previousElementSibling!.textContent='Validation loss'
  update(data,data.total)
  // A failed history request can leave the displayed fallback behind the cached response.
  displayedLive=publication(data)
  if(!done && feedDelayed(data)) state('STALE')
  field.replay()
}
if(cloud){
  const monitor={url:'/training.json'}
  const interval=250
  const requested=new URLSearchParams(location.search).get('epoch')
  let opening:Promise<typeof import('./training-history.ts')>|undefined
  let held:(Publication & {rows:Snapshot[]})|undefined
  pollTraining(interval,async()=>{
    const startup=runId?undefined:new AbortController()
    let preview:ReturnType<typeof setTimeout>|undefined
    // A tab return already queues a fresh poll. The live response in flight
    // can predate that return, so do not start a preview from it.
    const returned=startup && new Promise<undefined>(resolve=>{
      document.addEventListener('visibilitychange',()=>{
        clearTimeout(preview)
        if(!document.hidden){
          startup.abort()
          resolve(undefined)
        }
      },{signal:startup.signal})
    })
    try{
      const headers=lastLive?{'If-None-Match':lastLive.tag}:undefined
      const response=await fetch(monitor.url,{cache:'no-store',headers,signal:AbortSignal.timeout(3000)})
      const tag=response.headers.get('ETag')
      // Reuse only our monitor's snapshot. History retries and the stale clock still run on a 304.
      const data:Live|null=response.status===304 && lastLive?.tag===tag
        ? lastLive.data
        : response.ok?await response.json():null
      lastLive=data && tag?.startsWith('"watch-')?{tag,data}:undefined
      if(!data?.id) state('WAITING')
      else {
        const changed=data.id!==runId
        const republished=data.epoch===snapshots.length-1 && data.time>historyTime
        let pending=changed || republished || snapshots.length<=data.epoch
        if(pending){
          // A new run can be visible before its history is available.
          if(changed && snapshots.length){
            recent=[]
            closeBatch()
            snapshots=[]
            inspecting=before=false
            group='same'
            playSeed=12690
            showLive(data)
          }
          const linked=!runId && requested!==null
          const unseen=!snapshots.length && !linked && !matches(displayedLive,data)
          // Give normal review one poll interval before showing just the field.
          // Reuse an unfinished import on return. Once the download starts,
          // readHistory checks for replacements and keeps progress alive.
          if(startup && unseen && !document.hidden) preview=setTimeout(()=>showLive(data),interval)
          opening??=import('./training-history.ts').catch(error=>{opening=undefined;throw error})
          const reader=await (returned?Promise.race([returned,opening]):opening)
          if(!reader) return
          const {readHistory,checkpointChanged}=reader
          const prefix=held?.id===data.id && held.epoch<data.epoch?held.rows:changed || republished?[]:snapshots
          const next=held && matches(held,data)?held.rows:await readHistory('/steps.json',data,prefix,monitor)
          if(next===undefined) return
          held=undefined
          // History can finish before the return check. Keep its verified rows
          // for the queued poll without consuming a link or starting an old play.
          if(startup && !model && (document.hidden || startup.signal.aborted)){
            if(next) held={...publication(data),rows:next}
            return next?data:undefined
          }
          if(next){
            const selected=slider.valueAsNumber
            // Revealing the controls should not restart the very same live play.
            const playing=!snapshots.length && displayedLive?.id===data.id && epoch===data.epoch &&
              JSON.stringify(model)===JSON.stringify(next[data.epoch].weights)
            // Only a verified append preserves the original history prefix.
            const replaced=next[0]!==snapshots[0]
            const refresh=inspecting && !changed && replaced && (batchView.open ||
              checkpointChanged(snapshots,next,selected) ||
              checkpointChanged(snapshots,next,selected-1))
            pending=false
            historyTime=data.time
            if(replaced && snapshots.length){recent=[];closeBatch()}
            runId=data.id
            totalEpochs=data.total
            rates=data.rates
            snapshots=next
            prepareHistory()
            if(!inspecting && data.epoch===data.total && linked) {
              const n=Number(requested)
              inspect(Number.isInteger(n) && n>=0 && n<=data.total?n:data.total)
            }else if(!inspecting) review(data.epoch,!playing)
            else if(refresh) inspect(selected)
            else {
              slider.max=String(data.epoch)
              btn('forward').disabled=slider.valueAsNumber===data.epoch
            }
          }else if(unseen && model!==data.weights) showLive(data)
        }
        if(inspecting) state('REVIEW')
        else if(pending && (snapshots.length || !model)) state('WAITING')
        else state(done?'FINISHED':feedDelayed(data)?'STALE':'LIVE')
        // Match Timing only after history catches up. During review, done describes the selected epoch.
        if(!pending && snapshots.length===data.epoch+1) return data
      }
    }catch{state('OFFLINE')}
    finally{
      clearTimeout(preview)
      startup?.abort()
    }
  })
}else if(import.meta.env.DEV) samples.restore(import.meta.url).then(train)
else train()

function train(){
  if(paused){
    waitingForResume=true
  }else{
    let delay=3000
    // Keep batches small while the field is animating.
    const limit=model?2:20
    let {value}=local.next()
    for(let i=1;i<limit && value===null;i++) ({value}=local.next())
    if(value==='ready'){
      sampling?.port1.close()
      sampling?.port2.close()
      sampling=undefined
      delay=Math.max(0,firstUpdateAt-performance.now())
    }
    else if(value) {
      snapshots.push(value)
      rates[value.epoch]=value.reception
      prepareHistory()
      if(!inspecting) review(value.epoch)
      else {
        slider.max=String(value.epoch)
        btn('forward').disabled=slider.valueAsNumber===value.epoch
      }
      display(follow?history.length-1:scrub.valueAsNumber-1)
      if(value.epoch===60) return
      if(value.epoch===0) firstUpdateAt=performance.now()+delay
    }else if(!sampling){
      // Nested timers can take a second per batch in a hidden tab.
      // Use one queue for both sets of samples, then time the first update.
      state('SAMPLING')
      sampling=new MessageChannel()
      sampling.port1.onmessage=train
    }
    if(sampling) return sampling.port2.postMessage(null)
    window.setTimeout(train,delay)
  }
}

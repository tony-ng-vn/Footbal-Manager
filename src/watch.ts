import { showMath, type Batch } from './update-view.ts'
import { fit, type Update } from './browser-fit.ts'
import { passStart, passOptions } from './pass-scenarios.ts'
import { recordPossession, possession, type Sample } from './possession.ts'
import { passInput, predict, reflect, choose, timings, type Network } from './pass-model.ts'
import { Playback } from './playback.ts'

const el=(id:string)=>document.getElementById(id)!
const source=el('source') as HTMLSelectElement
const cloud=location.protocol!=='file:' && new URLSearchParams(location.search).get('cloud')==='1'
source.value=cloud?'cloud':'local'
source.hidden=location.protocol==='file:'
source.onchange=()=>location.search=source.value==='cloud'?'?cloud=1':''
el('again').onclick=()=>location.reload()
el('again').hidden=el('pause').hidden=cloud
let paused=false
let done=false
let model:Network|undefined
let epoch=0
let rates:number[]=[]
const state=(s:string)=>el('state').textContent=s
el('pause').onclick=()=>{
  paused=!paused
  el('pause').textContent=paused?'▶':'II'
  el('pause').setAttribute('aria-label',paused?'Resume training':'Pause training')
  state(paused?'PAUSED':done?'FINISHED':model?'LIVE':'SAMPLING')
}

function update(data:{weights:Network,epoch:number,bce:number,reception:number},total=60){
  model=data.weights
  epoch=data.epoch
  done=epoch===total
  state(done?'FINISHED':'LIVE')
  el('epoch').textContent=epoch+' / '+total
  el('rate').textContent=(data.reception*100).toFixed(1)+'%'
  el('loss').textContent=data.bce.toFixed(3)
  el('progress').firstElementChild!.setAttribute('style','width:'+100*epoch/total+'%')
  rates[epoch]=data.reception
  const floor=Math.min(.72,...rates)-.01
  const ctx=(el('curve') as HTMLCanvasElement).getContext('2d')!
  ctx.clearRect(0,0,640,120)
  ctx.beginPath()
  rates.forEach((r,i)=>ctx.lineTo(10+620*i/total,110-100*(r-floor)/(1-floor)))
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
let inspecting=false, before=false, revision=0, totalEpochs=60
let group:'wins'|'losses'|'same'='same'
let caseIndex=0, playSeed=12690
function bestEpoch(){
  return snapshots.reduce((a,b)=>b.reception>a.reception ||
    (b.reception===a.reception && b.bce<a.bce)?b:a).epoch
}
const slider=el('epochs') as HTMLInputElement
const btn=(id:string)=>el(id) as HTMLButtonElement

const batchView=el('batchView') as HTMLDetailsElement
const batchSlider=el('batch') as HTMLInputElement
const mathView=el('mathView') as HTMLDetailsElement
let batches:Batch[]=[], learningRate=0, request=0
const percent=(p:number)=>Number((p*100).toFixed(3))+'%'
const hits=(s:string)=>s.split('1').length-1
function closeBatch(){
  request++
  batches=[]
  batchView.open=false
}
function stepTo(i:number){
  if(!batches.length) return
  batchSlider.value=String(i)
  group='same'
  before=false
  review(slider.valueAsNumber)
}
batchSlider.oninput=()=>stepTo(batchSlider.valueAsNumber)
el('less').onclick=()=>stepTo(batchSlider.valueAsNumber-1)
el('more').onclick=()=>stepTo(batchSlider.valueAsNumber+1)
mathView.ontoggle=()=>{if(batches.length) review(slider.valueAsNumber)}
batchView.ontoggle=async()=>{
  const id=++request, n=slider.valueAsNumber
  if(!batchView.open){
    batches=[]
    if(inspecting) review(n)
    return
  }
  inspecting=true
  state('REVIEW')
  el('stepLabel').textContent='Loading…'
  try{
    const data=await (await fetch('/updates/'+n,{cache:'no-store'})).json()
    if(id!==request) return
    if(!data || data.id!==runId) throw Error()
    batches=data.batches
    learningRate=data.lr
    batchSlider.max=String(batches.length)
    stepTo(1)
  }catch{el('stepLabel').textContent='Update details unavailable'}
}
function plotSteps(n:number,i:number){
  const c=(el('stepsCurve') as HTMLCanvasElement).getContext('2d')!
  const counts=[hits(snapshots[n-1].hits),...batches.map(b=>hits(b.hits))]
  const lo=Math.min(...counts), hi=Math.max(...counts)
  const x=(j:number)=>10+1030*j/batches.length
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

function review(n:number){
  const checkpoint=snapshots[n]
  if(!checkpoint) return
  const i=batchSlider.valueAsNumber
  const batch=batches[i-1]
  const now=batch??checkpoint
  const prev=batch && i>1?batches[i-2]:snapshots[n-1]??checkpoint
  el('explain').hidden=!cloud || !n
  if(batch){
    el('stepLabel').textContent='Update '+i+' of '+batches.length
    btn('less').disabled=i===1
    btn('more').disabled=i===batches.length
    plotSteps(n,i)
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
  el('net').textContent=hits(prev.hits)+' → '+hits(now.hits)+' completed out of '+now.hits.length+' ('+(diff>0?'+':'')+diff+')'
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
  el('rate').textContent=percent(hits(chosen.hits)/chosen.hits.length)
  if(batch){
    el('epoch').textContent=String(n)+' · '+(before?i-1:i)+'/'+batches.length
    el('loss').textContent=batch.loss.toFixed(5)
    if(mathView.open) showMath(batch,prev.weights,learningRate,playSeed)
  }
  el('loss').previousElementSibling!.textContent=batch?'Training loss before update':'Validation loss'
  const best=bestEpoch()
  const tied=snapshots.filter(s=>s.reception===rates[best]).length>1
  el('finish').textContent=rates.length===totalEpochs+1?
    'Training complete · '+totalEpochs+' epochs planned · Best '+percent(rates[best])+' at epoch '+best+(tied?' · Lower loss broke the tie':''):''
  el('prior').textContent=batch?'Before update':'Epoch '+(n-1)
  el('current').textContent=batch?'After update':'Epoch '+n
  if(inspecting) state('REVIEW')
  if(batch) el('pair').textContent='Epoch '+n
  revision++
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
el('bestEpoch').onclick=()=>inspect(bestEpoch())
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

function field(){
  const tile=document.createElement('section')
  tile.innerHTML='<canvas width="1000" height="500"></canvas><span></span><i></i>'
  el('grid').append(tile)
  const ctx=tile.querySelector('canvas')!.getContext('2d')!
  const tag=tile.querySelector('span')!, result=tile.querySelector('i')!
  let run:Sample[]=[]
  let shown=-1, width=0, broadcast=""
  const clock=new Playback(possession,0,(_,tick)=>run[tick].frame)
  function start(){
    // Hold geometry constant to isolate what changed in the policy.
    const id=playSeed
    shown=revision
    broadcast=runId
    const world=passStart(id)
    const scores=predict(model!,reflect(passInput(world)))
    const action=choose(scores)
    run=recordPossession(world,passOptions(timings[action]))
    clock.restart(possession,id,run.length-1)
    clock.setPaused(false)
    width=24
    for(const {frame} of run) for(const p of [...frame.players,frame.ball])
      width=Math.max(width,2*Math.abs(p.x)+3,4*Math.abs(p.y)+6)
    tag.textContent=(action?'Wait 0.35 s':'Pass now')+' · Estimated chance of a completed pass · '+percent(scores[action])
    result.hidden=true

  }
  return (dt:number)=>{
    if(tile.clientWidth===0 || !model) return
    if(shown!==revision || broadcast!==runId) start()
    clock.advance(dt)
    if(clock.paused){

      const owner=run.at(-1)!.control
      result.hidden=false
      result.textContent=owner==='home-7'?'✓ #7 received':owner==='away-3'?'#3 intercepted':owner?'Recovered':'Loose'
      result.style.color=owner==='home-7'?'#cbff80':'#fff'
    }
    const frame=clock.interpolated()
    const X=(x:number)=>500+x*1000/width, Y=(y:number)=>250+y*1000/width
    const dot=(x:number,y:number,r:number,color:string)=>{
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.fillStyle=color
      ctx.fill()
    }
    ctx.fillStyle='#14674f'
    ctx.fillRect(0,0,1000,500)
    ctx.fillStyle='#ffffff08'
    for(let x=0;x<1000;x+=200) ctx.fillRect(x,0,100,500)
    ctx.strokeStyle='#ffffff45'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.arc(500,250,9150/width,0,Math.PI*2)
    ctx.moveTo(500,0)
    ctx.lineTo(500,500)
    ctx.stroke()
    dot(500,250,5,'#ffffff80')
    for(let i=Math.max(0,clock.tick-11);i<clock.tick;i++){
      const b=run[i].frame.ball
      dot(X(b.x),Y(b.y),7-(clock.tick-i)*.45,'#fff9')
    }
    for(const p of frame.players){
      const x=X(p.x), y=Y(p.y)
      dot(x+4,y+7,27,'#05231b70')
      dot(x,y,27,'#092c26')
      dot(x,y,24,p.team?'#83baff':'#ffd24e')
      ctx.font='bold 28px system-ui'
      ctx.fillStyle='#10201e'
      ctx.textAlign='center'
      ctx.fillText(String(p.number),x,y+10)
    }
    dot(X(frame.ball.x),Y(frame.ball.y),14,'#13372e')
    dot(X(frame.ball.x),Y(frame.ball.y),11,'white')
  }
}

const draw=field()
let last=performance.now()
function animate(now:number){
  if(!paused || inspecting) draw(Math.max(0,Math.min(250,now-last)))
  last=now
  requestAnimationFrame(animate)
}
requestAnimationFrame(animate)

const history:Update[]=[]
const trace=el('trace') as HTMLDetailsElement
const scrub=el('scrub') as HTMLInputElement
trace.hidden=cloud
trace.open=!cloud && location.search.includes('trace')
let follow=true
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
  trace.querySelectorAll('canvas').forEach((canvas,i)=>{
    const values=history.map(r=>[r.loss,r.gradient,r.after][i])
    const min=Math.min(...values,0),max=Math.max(...values,0)
    const x=(j:number)=>10+580*j/Math.max(1,values.length-1)
    const y=(j:number)=>110-100*(values[j]-min)/(max-min||1)
    const c=canvas.getContext('2d')!
    c.clearRect(0,0,600,120)
    c.beginPath()
    values.forEach((_,j)=>c.lineTo(x(j),y(j)))
    c.strokeStyle=['#ffd24e','#83baff','#caff83'][i]
    c.lineWidth=3
    c.stroke()
    c.beginPath()
    c.arc(x(index),y(index),8,0,Math.PI*2)
    c.fillStyle='white'
    c.fill()
  })
}
function selectStep(i:number){follow=false;display(i)}
scrub.oninput=()=>selectStep(scrub.valueAsNumber-1)
el('first').onclick=()=>selectStep(0)
el('minus').onclick=()=>selectStep(scrub.valueAsNumber-2)
el('plus').onclick=()=>selectStep(scrub.valueAsNumber)
el('follow').onclick=()=>{follow=true;display(history.length-1)}
trace.ontoggle=()=>display(follow?history.length-1:scrub.valueAsNumber-1)
const local=fit(u=>history.push(u))
let runId=''
async function train(){
  let delay=250
  if(cloud){
    try{
      const response=await fetch('/training.json',{cache:'no-store',signal:AbortSignal.timeout(3000)})
      const data=response.ok?await response.json():null
      if(!data) state('WAITING')
      else {
        if(data.id!==runId || snapshots.length<=data.epoch){
          const steps=await (await fetch('/steps.json',{cache:'no-store'})).json()
          if(data.id!==runId){closeBatch();runId=data.id;snapshots=[];inspecting=false;group='same'}
          totalEpochs=data.total
          rates=data.rates
          if(steps?.id===runId && steps.snapshots.length>data.epoch){
            snapshots=steps.snapshots.slice(0,data.epoch+1)
            if(!inspecting && data.epoch===data.total && !model && location.search.includes('epoch=')) {
              const n=Number(new URLSearchParams(location.search).get('epoch'))
              inspect(Number.isInteger(n) && n>=0 && n<=data.total?n:data.total)
            }else if(!inspecting) review(data.epoch)
            else {
              slider.max=String(data.epoch)
              btn('forward').disabled=slider.valueAsNumber===data.epoch
            }
          }else if(epoch!==data.epoch || !model){
            el('review').hidden=true
            update(data,data.total)
            revision++
          }
        }
        if(!inspecting && !done) state(Date.now()-data.time>15000?'STALE':'LIVE')
      }
    }catch{state('OFFLINE')}
  }else if(!paused){
    const {value}=local.next()
    if(value) {
      snapshots.push(value)
      rates[value.epoch]=value.reception
      if(!inspecting) review(value.epoch)
      else {
        slider.max=String(value.epoch)
        btn('forward').disabled=slider.valueAsNumber===value.epoch
      }
      display(follow?history.length-1:scrub.valueAsNumber-1)
    }
    else {state('SAMPLING');delay=0}
    if(value?.epoch===60) return
    if(value) delay=3000
  }
  window.setTimeout(train,delay)
}
void train()

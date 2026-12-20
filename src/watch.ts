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

function field(index:number){
  const tile=document.createElement('section')
  tile.innerHTML='<canvas width="1000" height="500"></canvas><span></span><i></i>'
  el('grid').append(tile)
  const ctx=tile.querySelector('canvas')!.getContext('2d')!
  const tag=tile.querySelector('span')!, result=tile.querySelector('i')!
  let run:Sample[]=[]
  let round=0, hold=0, width=0
  const clock=new Playback(possession,0,(_,tick)=>run[tick].frame)
  function start(){
    const seed=[12690,12387,12007,12014][index]
    const id=round%3===0?seed:12000+(round*4+index)%800
    round++
    const world=passStart(id)
    const action=choose(predict(model!,reflect(passInput(world))))
    run=recordPossession(world,passOptions(timings[action]))
    clock.restart(possession,id,run.length-1)
    clock.setPaused(false)
    width=24
    for(const {frame} of run) for(const p of [...frame.players,frame.ball])
      width=Math.max(width,2*Math.abs(p.x)+3,4*Math.abs(p.y)+6)
    tag.textContent='E'+epoch+'　·　'+(action?'Wait':'Go')
    result.hidden=true
    hold=0
  }
  return (dt:number)=>{
    if(tile.clientWidth===0 || !model) return
    if(!run.length || hold>750) start()
    clock.advance(dt)
    if(clock.paused){
      hold+=dt
      const owner=run.at(-1)!.control
      result.hidden=false
      result.textContent=owner==='home-7'?'✓ Received':owner==='away-3'?'Intercepted':owner?'Recovered':'Loose'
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

const fields=Array.from({length:4},(_,i)=>field(i))
let last=performance.now()
function animate(now:number){
  if(!paused) fields.forEach(draw=>draw(Math.min(100,now-last)))
  last=now
  requestAnimationFrame(animate)
}
requestAnimationFrame(animate)

const history:Update[]=[]
const trace=el('trace') as HTMLDetailsElement
const scrub=el('scrub') as HTMLInputElement
trace.hidden=cloud
trace.open=!cloud && (location.protocol==='file:' || location.search.includes('trace'))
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
        if(data.id!==runId){runId=data.id;rates=[]}
        rates=data.rates
        update(data,data.total)
        if(!done && Date.now()-data.time>5000) state('STALE')
      }
    }catch{state('OFFLINE')}
  }else if(!paused){
    const {value}=local.next()
    if(value) {update(value);display(follow?history.length-1:scrub.valueAsNumber-1)}
    else {state('SAMPLING');delay=0}
    if(done) return
    if(value) delay=500
  }
  window.setTimeout(train,delay)
}
void train()

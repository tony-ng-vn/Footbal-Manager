import epochs from '../research/intelligence/results/epochs.json' with { type: 'json' }
import { passStart, passOptions } from './pass-scenarios.ts'
import { recordPossession, type Sample } from './possession.ts'
import { passInput, forward, reflect, timings, choices, choose } from './pass-model.ts'
import { TICK_HZ } from './types.ts'

const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const text = (id: string, value: string) => { el(id).textContent = value }
const button = (id: string, action: () => void) => { el(id).onclick = action }
const pct = (v:number) => (v*100).toFixed(1)+'%'
const fmt = (v:number) => v.toFixed(3)
const shirt = (id:string) => '#' + id.split('-')[1]
const table = (rows:string[][]) => '<table>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table>'
const seed = input('seed'), epoch = input('epoch'), timeline = input('timeline'), speed = input('velocity')
const unit = el('unit') as HTMLSelectElement
const field = el('field') as HTMLCanvasElement
for (let i=0; i<16; i++) unit.add(new Option(String(i+1),String(i)))
let runs: Sample[][], x: number[], selected: number, branch: number, tick = 0
let playing = 0, training = 0
let width = 24, editedSpeed = false
const current = () => runs[branch]
const last = () => current().length - 1

function stop() {
  clearInterval(playing)
  clearInterval(training)
  playing = training = 0
  text('play','Play ½×')
  text('train','Watch from 0')
}

function simulate(original = false) {
  stop()
  if (!seed.checkValidity() || !seed.value) seed.value = '12690'
  const start = passStart(seed.valueAsNumber)
  const across = reflect(passInput(start))[5]*6
  if (original) {
    editedSpeed = false
    speed.value = String(across)
    input('react').checked = false
  } else if (editedSpeed) {
    const [passer,,defender] = start.players
    const delta = (speed.valueAsNumber-across)*Math.sign(passInput(start)[3])
    defender.vx -= Math.sin(passer.facing)*delta
    defender.vy += Math.cos(passer.facing)*delta
  }
  x = reflect(passInput(start))
  text('speedLabel',(x[5]*6).toFixed(2)+' m/s')
  const labels = ['Pass distance','Run-up','#3 along lane','#3 across lane','Along velocity','Crossing velocity']
  el('inputs').innerHTML = table(labels.map((label,i)=>{
    const scale = [20,3,20,8,6,6][i]
    return [label,(x[i]*scale).toFixed(2)+(i<4?' m':' m/s'), '÷ '+scale,fmt(x[i])]
  }))
  runs = timings.map(t=>recordPossession(start,passOptions(t,input('react').checked ? 0 : 12)))
  width = 23
  for (const { frame } of runs.flat()) for (const p of [...frame.players,frame.ball]) {
    width = Math.max(width,2*Math.abs(p.x)+3,4*Math.abs(p.y)+5)
  }
  el('outcomes').innerHTML = table(runs.map((run,i)=>{
    const end = run.at(-1)!
    const y = end.control === 'home-7' && end.touches[0]?.player === 'home-8' && end.touches[0].action === 'pass'
    return [choices[i],end.control ? shirt(end.control)+' controls' : 'Loose','Label '+Number(y)]
  }))
  score()
}

function score(reset = true) {
  const index = epoch.valueAsNumber
  const {weights, reception, bce} = epochs[index]
  const {scores, hidden, logits} = forward(weights,x)
  selected = choose(scores)
  const k = Number(unit.value)
  text('math','\n'+x.map((v,i)=>fmt(v)+' × ('+fmt(weights.w1[k][i])+')').join('\n+ ')+'\n+ bias ('+fmt(weights.b1[k])+')\n→ tanh → '+fmt(hidden[k]))
  text('output',choices.map((name,i)=>{
    const part = hidden[k]*weights.w2[i][k]
    return name+' · unit '+(k+1)+' contributes '+fmt(part)+'\nOther units + bias = '+fmt(logits[i]-part)+
      '\nsigmoid('+fmt(logits[i])+') = '+pct(scores[i])
  }).join('\n\n'))
  for (const [i,id] of ['now','wait'].entries()) {
    el(id).innerHTML = choices[i]+'<strong>'+pct(scores[i])+'</strong><span>'+(selected===i?'Model choice':'Alternative')+'</span>'
  }
  text('choice','Estimated chance of #7 gaining control. #8 chooses once at the start. Click either score to run that timing.')
  text('epochLabel','Epoch '+index)
  text('metrics','Reception '+pct(reception)+'　·　Loss '+fmt(bce))
  const ctx = (el('chart') as HTMLCanvasElement).getContext('2d')!
  ctx.clearRect(0,0,720,148)
  ctx.beginPath()
  const y = (i:number) => 135-(epochs[i].reception-.78)*800
  epochs.forEach((_,i)=>ctx.lineTo(9+11.7*i,y(i)))
  ctx.strokeStyle='#87baa9'
  ctx.lineWidth=4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(9+11.7*index,y(index),8,0,Math.PI*2)
  ctx.fillStyle='#c5f882'
  ctx.fill()
  if (reset) show(selected)
  else show(branch,tick)
}

function show(i:number,t = 0) {
  branch = i
  timeline.max = String(last())
  ;['now','wait'].forEach((id,j)=>el(id).setAttribute('aria-pressed',String(j===i)))
  draw(t)
}

let displayed: Sample | undefined
function draw(t:number) {
  tick = Math.max(0, Math.min(t,last()))
  timeline.value = String(tick)
  const sample = current()[tick]
  text('branch',(branch===selected?'Model':'Override')+'　/　'+choices[branch])
  input('prev').disabled = tick===0
  input('next').disabled = input('event').disabled = tick===last()
  // Each simulation records a fresh sample per timing and tick. A new epoch
  // can make an override the model choice while leaving that sample unchanged.
  if (sample === displayed) return
  const {decisions,touches,control,ball} = sample
  const touch = touches.at(-1)
  const passer = decisions.find(d=>d.seen.self.id==='home-8')!
  const phase = control ? shirt(control)+' has kept the ball close and slow for 0.20 s.'
    : tick===last() ? 'Time expired without control.'
    : touch ? shirt(touch.player)+(touch.action==='pass'?' struck the ball':' touched the ball')+' at '+touch.time.toFixed(3)+' s. Control is still open.'
    : passer.intent.action==='hold' ? '#8 waits. The other players keep moving.'
    : '#8 approaches the ball. A pass requires boot contact.'
  text('status',phase+' Ball speed '+Math.hypot(ball.velocity.x,ball.velocity.y,ball.velocity.z).toFixed(2)+' m/s.')
  text('time','Tick '+tick+'　·　'+(tick/TICK_HZ).toFixed(2)+' s')
  const defender = decisions.find(d=>d.seen.self.id==='away-3')!
  text('defender','#3 · '+(defender.intent.action==='run'?'Continuing the initial run': 'Responding to play')+' · '+defender.intent.action)
  el('log').innerHTML = table(decisions.map(({seen,intent})=>[shirt(seen.self.id),intent.action,
    Math.hypot(seen.self.vx,seen.self.vy).toFixed(2)+' m/s']))+
    table(touches.map(c=>[c.time.toFixed(3)+' s',shirt(c.player),c.before.toFixed(2)+' → '+c.after.toFixed(2)+' m/s']))
  pitch(sample)
  displayed = sample
}

function pitch({ frame, decisions }:Sample) {
  const c = field.getContext('2d')!
  const scale = 1440/width
  const X = (x:number)=>720+x*scale, Y = (y:number)=>360+y*scale
  c.fillStyle='#16604b'
  c.fillRect(0,0,1440,720)
  c.fillStyle='#ffffff06'
  for (let i=0;i<1440;i+=240) c.fillRect(i,0,120,720)
  c.strokeStyle='#ffffff57'
  c.lineWidth=4
  c.beginPath()
  c.arc(720,360,9.15*scale,0,Math.PI*2)
  c.moveTo(720,0)
  c.lineTo(720,720)
  c.stroke()
  c.beginPath()
  for(const s of current().slice(0,tick+1)) c.lineTo(X(s.frame.ball.x),Y(s.frame.ball.y))
  c.strokeStyle='#ffffffe0'
  c.stroke()
  for (const {seen:{self:p}} of decisions) {
    c.save()
    c.translate(X(p.x),Y(p.y))
    c.fillStyle=p.team?'#7dbaff':'#ffd058'
    c.beginPath()
    c.arc(0,0,31,0,Math.PI*2)
    c.fill()
    c.font='bold 34px system-ui'
    c.textAlign='center'
    c.fillStyle='#0c1615'
    c.fillText(String(p.number),0,12)
    const v = Math.hypot(p.vx,p.vy)
    if(v>.15) {
      c.rotate(Math.atan2(p.vy,p.vx))
      const len = 38+24*v
      c.beginPath()
      c.moveTo(35,0)
      c.lineTo(len,0)
      c.lineTo(len-12,-10)
      c.moveTo(len,0)
      c.lineTo(len-12,10)
      c.stroke()
    }
    c.restore()
  }
  c.beginPath()
  c.arc(X(frame.ball.x),Y(frame.ball.y),15,0,Math.PI*2)
  c.fillStyle='white'
  c.fill()
  c.strokeStyle='#0c1615'
  c.stroke()
}

// Restoring the context or setting a canvas dimension clears its pixels.
const repaint = () => pitch(current()[tick])
field.addEventListener('contextrestored', repaint)
new MutationObserver(repaint).observe(field, {attributeFilter:['width','height']})

button('play',()=>{
  if (playing) return stop()
  stop()
  if (tick===last()) draw(0)
  text('play','Pause')
  playing = window.setInterval(()=>{draw(tick+1); if(tick===last()) stop()},2000/TICK_HZ)
})
button('train',()=>{
  if(training) return stop()
  stop()
  epoch.value='0'
  score()
  text('train','Pause training')
  training=window.setInterval(()=>{
    epoch.stepUp()
    score()
    if(epoch.valueAsNumber===epochs.length-1) stop()
  },300)
})
button('best',()=>{stop();epoch.value='55';score()})
epoch.oninput=()=>{stop();score()}
unit.onchange=()=>{stop();score(false)}
button('event',()=>{
  stop()
  const start = current()[tick]
  const next = current().findIndex((s,i)=>i>tick && (s.touches.length!==start.touches.length ||
    s.decisions.some((d,j)=>d.intent.action!==start.decisions[j].intent.action)))
  draw(next<0?last():next)
})
button('prev',()=>{stop();draw(tick-1)})
button('next',()=>{stop();draw(tick+1)})
button('reset',()=>{stop();draw(0)})
timeline.oninput=()=>{stop();draw(timeline.valueAsNumber)}
button('now',()=>{stop();show(0)})
button('wait',()=>{stop();show(1)})
button('restore',()=>simulate(true))
seed.onchange=()=>simulate(true)
speed.oninput=()=>{editedSpeed=true;simulate()}
input('react').onchange=()=>simulate()
button('new',()=>{seed.value=String((seed.valueAsNumber+1)>>>0);simulate(true)})
button('rescue',()=>{seed.value='12690';simulate(true)})
button('cost',()=>{seed.value='12387';simulate(true)})
if (location.protocol==='file:') el('back').hidden=true
seed.value=new URLSearchParams(location.search).get('seed')??'12690'
simulate(true)

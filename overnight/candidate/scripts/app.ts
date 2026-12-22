import { TICK_HZ as hz } from '../../../src/types.ts'
import type { MatchEvent } from '../../../src/small-match/model.ts'
import { chapters, clock, cueAt, shirt, timeAt, verb, type Chapter, type Mark } from './cues.ts'
import { session } from './record.ts'
import { subjects } from './lens.ts'
import { pitch } from './view.ts'

export { session, cueAt, chapters }

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const text = (key: string, value: string) => {
  if (el(key).textContent !== value) el(key).textContent = value
}
const opt = (id: string) => el<HTMLSelectElement>(id)
const button = (id: string) => el<HTMLButtonElement>(id)
const seconds = (e: MatchEvent) => e.time.toFixed(4) + ' s'
const description = (e: MatchEvent) => (e.player ? shirt(e.player) + ' ' : '') + verb(e)
const title = (s: string) => s[0].toUpperCase() + s.slice(1)

function vision(p: ReturnType<typeof cueAt>) {
  const { self, sight, gaze } = p
  const bearing = document.getElementById('bearing')!, dot = document.getElementById('spot')!
  const relative = (a: number) => Math.atan2(Math.sin(a-self.facing), Math.cos(a-self.facing)) * 180 / Math.PI
  text('observed','Private view at ' + (p.tick/hz).toFixed(2) + ' s')
  text('sight',sight.kind === 'unknown' ? 'No ball in memory'
    : sight.kind === 'announced' ? 'Restart announced'
    : sight.kind === 'last' ? 'Last seen ' + sight.age!.toFixed(2) + ' s ago' : 'Ball in sight')
  if (gaze === undefined) {
    bearing.setAttribute('visibility','hidden')
    text('gaze','Gaze unavailable')
  } else {
    const d = relative(gaze)
    bearing.setAttribute('visibility','visible')
    bearing.setAttribute('transform','rotate(' + d + ')')
    text('gaze', Math.abs(d) < .5 ? 'Looking straight ahead' :
      'Gaze ' + Math.round(Math.abs(d)) + ' deg ' + (d>0?'right':'left'))
  }
  if (sight.point) {
    const dx=sight.point.x-self.x, dy=sight.point.y-self.y
    const angle=relative(Math.atan2(dy,dx))
    dot.setAttribute('visibility','visible')
    dot.setAttribute('transform','rotate(' + angle + ') translate(0 -33)')
    dot.setAttribute('fill',sight.kind==='seen' ? '#f4d57b' : '#142225')
    text('position',Math.hypot(dx,dy).toFixed(2) + (sight.kind==='last'?' m to last sighting':' m to ball'))
  } else {
    dot.setAttribute('visibility','hidden')
    text('position',sight.kind==='announced'?'Public spot only':'No position to show')
  }
  text('request',title(p.request.action))
  text('swing',p.request.swing > 0 ? p.request.swing.toFixed(2) + ' m/s swing' : 'No swing requested')
  text('reason',p.request.reason)
}

async function start() {
  const lab=session()
  const { replay:r,config }=lab
  const list=chapters(lab)
  const canvas=el<HTMLCanvasElement>('pitch')
  const view=await pitch(canvas,lab)
  const player=opt('player'), passage=opt('passage'), camera=opt('camera'), rate=opt('rate')
  const seek=el<HTMLInputElement>('seek')
  const dialog=el<HTMLDialogElement>('changes')
  const name=(id: string) => {
    const body=r.roster.find(p=>p.id===id)!
    return config.teams[body.team].roster.find(p=>p.number===body.number)!.name
  }
  const teamColour=(id: string) => id.startsWith('home-') ? '#85d4ff' : '#ff667a'
  for (const p of r.roster) player.add(new Option(shirt(p.id)+' / '+name(p.id),p.id))
  let at=0, selected: number | undefined, chapter=list[0], running=false, restart=false
  let last=0, handle=0, inspecting=false
  const stories=el('stories')
  const group=(label: string) => {
    const g=document.createElement('optgroup')
    g.label=label
    passage.append(g)
    return g
  }
  const receptions=group('Receptions'), empty=group('Requests without contact'), events=group('Jump to a real event')
  for (const [i,c] of list.entries()) {
    const parent=c.miss ? empty : receptions
    parent.append(new Option(shirt(c.player)+' / '+c.title+' / '+(c.focus.at/hz).toFixed(2)+' s',String(i)))
    if (i>1) continue
    const b=document.createElement('button'), number=document.createElement('i'), kind=document.createElement('span')
    number.textContent=c.player.split('-')[1]
    if (c.player.startsWith('home-')) number.style.background='#237096'
    kind.textContent=c.title
    b.append(number, name(c.player),kind)
    b.onclick=()=>choose(String(i))
    stories.append(b)
  }
  for (const [i,e] of r.events.entries()) if (e.player)
    events.append(new Option(seconds(e)+' / '+description(e),'event-'+i))
  const original=JSON.parse(el('versions').textContent!) as { index:number, before:MatchEvent, after:MatchEvent }
  const changed=r.events[original.index]
  if (JSON.stringify(changed)!==JSON.stringify(original.after)) throw new Error('The embedded comparison does not match this build.')
  text('old',description(original.before)+' at '+seconds(original.before))
  text('new',description(changed)+' at '+seconds(changed))
  text('change-intro','At event '+(original.index+1)+', the player or action first differs. Earlier events also shift in time or position.')

  function draw() {
    const id=player.value
    const p=cueAt(r,id,at,selected)
    const tag=view(at,chapter,id,camera.value as 'follow'|'close'|'high')
    if (!tag) return
    const {player:actor,rival}=subjects(lab,chapter)
    const compareId=id===actor ? rival : actor
    const label=el('tag')
    label.style.left=tag.x+'px'
    label.style.top=tag.y+'px'
    el('lab').style.setProperty('--team',teamColour(id))
    text('tag',shirt(id))
    text('stamp',clock(at))
    text('pace',rate.value+'x')
    text('compare-text','See '+shirt(compareId))
    el('perspective').dataset.player=compareId
    const lastEvent=r.events[p.latest]
    const miss=chapter.miss
    const dry=miss && p.tick>=miss.start && p.tick<=miss.end
    el('latest').hidden=!dry && (!lastEvent || at-timeAt(lastEvent)>hz*.9)
    if (dry) text('latest','No contact on ticks '+miss.start+'-'+miss.end)
    else if (lastEvent) text('latest',description(lastEvent)+' / '+seconds(lastEvent))
    if (inspecting) {
      text('identity',name(id))
      text('tick','Tick '+p.tick)
      vision(p)
      text('opponent',shirt(p.nearest.id)+' / '+p.nearest.gap.toFixed(2)+' m away')
      text('visible',p.nearest.visible ? 'Nearest opponent in sight' : 'Nearest opponent outside current sight')
      el('nearest').dataset.player=p.nearest.id
      const e=p.next===undefined ? undefined : r.events[p.next]
      button('next').disabled=!e
      text('outcome',e ? description(e) : 'End of recording')
      text('when',e ? seconds(e) : '')
      el('next').dataset.index=String(p.next)
    }
    seek.value=String(at)
    seek.style.setProperty('--progress',100*(at-chapter.start)/(chapter.end-chapter.start)+'%')
    seek.setAttribute('aria-valuetext',clock(at))
    const active=chapter.marks.findLastIndex(m=>m.at<=at)
    Array.from(el('marks').children).forEach((node,i)=>node.setAttribute('aria-current',String(i===active)))
    button('back').disabled=at<=chapter.start
    button('step').disabled=at>=chapter.end
    button('play').setAttribute('aria-label',running?'Pause':'Play')
    document.getElementById('play-icon')!.setAttribute('href',running?'#icon-pause':'#icon-play')
    el('lab').dataset.state=running?'playing':'paused'
    el('lab').dataset.tick=String(p.tick)
    el('lab').dataset.event=String(p.latest)
  }
  function pause() {
    running=false
    cancelAnimationFrame(handle)
  }
  function go(time:number,event?:number) {
    pause()
    restart=false
    selected=event
    at=Math.max(chapter.start,Math.min(time,chapter.end))
    draw()
  }
  function layout() {
    seek.min=String(chapter.start)
    seek.max=String(chapter.end)
    el('marks').replaceChildren()
    el('pins').replaceChildren()
    for (const mark of chapter.marks) {
      const b=document.createElement('button')
      b.textContent=mark.label
      b.title=mark.label+' at '+clock(mark.at)
      b.dataset.at=String(mark.at)
      b.onclick=()=>go(mark.at,mark.event)
      el('marks').append(b)
      const pin=document.createElement('i')
      pin.style.left=100*(mark.at-chapter.start)/(chapter.end-chapter.start)+'%'
      el('pins').append(pin)
    }
    Array.from(stories.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(list[i]===chapter)))
  }
  function byEvent(index:number): Chapter {
    const e=r.events[index]
    const at=timeAt(e), id=e.player ?? player.value
    const focus:Mark={at,event:index,label:title(verb(e))}
    const marks=r.events.flatMap((q,i)=>Math.abs(i-index)<=2
      ? [{label:i===index ? focus.label : description(q),at:timeAt(q),event:i}] : [])
    return { player:id, title:focus.label, start:0, end:r.end, marks, focus }
  }
  function choose(value:string) {
    pause()
    passage.value=value
    chapter=value.startsWith('event-')?byEvent(Number(value.slice(6))):list[Number(value)]
    player.value=chapter.player
    layout()
    go(chapter.focus.at,chapter.focus.event)
    restart=!value.startsWith('event-')
  }
  function mode(inspect:boolean, id?: string) {
    pause()
    inspecting=inspect
    el('lab').dataset.mode=inspect?'inspect':'watch'
    el('watch').setAttribute('aria-pressed',String(!inspect))
    el('inspect').setAttribute('aria-pressed',String(inspect))
    el('details').hidden=!inspect
    if (id) {
      player.value=id
      restart=false
    }
    draw()
  }
  function advance(now:number) {
    at=Math.min(chapter.end,at+Math.min(125,now-last)*hz*Number(rate.value)/1000)
    last=now
    running=at<chapter.end
    draw()
    if (running) handle=requestAnimationFrame(advance)
  }
  function play() {
    if (running) return go(at)
    if (restart || at>=chapter.end) at=chapter.start
    restart=false
    selected=undefined
    running=true
    last=performance.now()
    handle=requestAnimationFrame(advance)
  }
  button('play').onclick=play
  canvas.onclick=play
  button('reset').onclick=()=>{ go(chapter.start); play() }
  button('back').onclick=()=>go(Math.ceil(at)-1)
  button('step').onclick=()=>go(Math.floor(at)+1)
  seek.oninput=()=>go(seek.valueAsNumber)
  passage.onchange=()=>choose(passage.value)
  player.onchange=()=>mode(true,player.value)
  rate.onchange=camera.onchange=()=>draw()
  button('watch').onclick=()=>mode(false)
  button('inspect').onclick=()=>mode(true)
  for (const key of ['perspective','nearest']) button(key).onclick=()=>mode(true,el(key).dataset.player)
  button('next').onclick=()=>{
    const i=Number(el('next').dataset.index), t=timeAt(r.events[i])
    if (t>chapter.end) {
      chapter=byEvent(i)
      passage.value='event-'+i
      layout()
    }
    go(t,i)
  }
  el('about').onclick=()=>{
    pause()
    draw()
    dialog.showModal()
  }
  button('jump-change').onclick=()=>{
    dialog.close()
    const i=list.findIndex(c=>c.passage?.contact===changed)
    choose(i<0?'event-'+original.index:String(i))
    mode(true)
  }
  button('save').onclick=()=>{
    const data={ version:'Joint',fixture:config,seconds:r.end/hz,hz,events:r.events }
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)+'\n'],{type:'application/json'}))
    const a=document.createElement('a')
    a.download='Joint-'+config.seed+'-events.json'
    a.href=url
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  document.addEventListener('keydown',e=>{
    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLSelectElement) return
    if (e.code==='Space' && !(e.target instanceof HTMLButtonElement)) play()
    else if (e.code==='ArrowLeft') button('back').click()
    else if (e.code==='ArrowRight') button('step').click()
    else if (e.code==='KeyR') button('reset').click()
    else return
    e.preventDefault()
  })
  document.addEventListener('visibilitychange',()=>{ if (document.hidden && running) go(at) })
  el('status').hidden=true
  el('lab').hidden=false
  choose('0')
  new ResizeObserver(()=>{ if (!running) draw() }).observe(canvas)
}
if (typeof document!=='undefined') start().catch(e=>{
  const status=el('status')
  status.hidden=false
  status.setAttribute('role','alert')
  status.textContent='Replay unavailable. '+e.message
})

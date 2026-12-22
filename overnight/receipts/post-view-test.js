(()=>{
 const check=(t,n)=>{if(!t)throw Error(n)}
 let hits=0, ctrl=0, bounded=0
 const width=document.body.clientWidth
 check(document.body.scrollWidth<=width+1,'overflow on load')
 check(get('play').textContent==='Play from start','initial state')
 const cases=get('cases').children
 for(let i=0;i<4;i++){
  cases[i].click()
  check(cases[i].getAttribute('aria-pressed')==='true','tab')
  const header=story.name
  for(let k=0;k<=84;k++){
   const b=film.trials[0].f[k]
   const c=canvases[0],d=canvases[1],W=c.clientWidth,H=c.clientHeight
   check(d.clientWidth===W&&d.clientHeight===H,'mismatched camera')
   frame=k
   const a=bounds(W,H)
   for(const r of film.trials){
    const f=r.f[k]
    for(const w of [f.p[film.idx],f.b]){
     const x=a.x(w[0]),y=a.y(w[1])
     check(Math.min(x,y,W-x,H-y)>Math.max(4,.33*a.k),'crop '+header+' '+k)
     bounded++
    }
   }
  }
  get('play').textContent='Play from start'
  get('play').click()
  check(active&&frame===0,'restart')
  cancelAnimationFrame(raf)
  advance(start+1001)
  check(frame===10,'slow playback')
  get('play').click()
  check(!active,'pause')
  get('next').click()
  check(frame===11,'next')
  get('prev').click()
  check(frame===10,'prev')
  const range=get('scrub')
  range.value=25;range.dispatchEvent(new Event('input'))
  check(frame===25,'slider')
  for(const [j,b] of Array.from(get('jumps').children).entries()){
   b.click();check(frame===[0,24,toFrame(story.cut),toFrame(story.last)][j],'jump')
   ctrl++
  }
  get('log').open=true
  for(let j=0;j<2;j++){
   film.trials[j].ev.forEach((e,k)=>{
    const b=get('dot'+j+'-'+k)
    b.click()
    check(b.classList.contains('sel'),'event')
    check(time()+1e-8>=e.time&&time()-e.time<.05000001,'timing')
    check(get('why'+j).textContent.includes(fmt(e.time)),'selected exact time')
    hits++
   })
  }
  get('log').open=false
  check(document.body.scrollWidth<=width+1,'overflow on '+i)
 }
 get('cases').children[0].click()
 get('log').open=true
 get('dot0-1').click()
 const t0=frame
 get('dot0-2').click()
 check(t0===frame&&time()===7.8,'two contacts in same frame')
 get('log').open=false
 console.log('VERIFIED '+bounded+' in-bounds player/ball positions, '+hits+' contact selections, '+ctrl+' timeline jumps, 4 switches, slow playback, pause, step, seek and sub-frame order at '+width)
})()

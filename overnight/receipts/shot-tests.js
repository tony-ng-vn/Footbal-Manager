(()=>{
 const test=(x,m)=>{if(!x)throw Error(m)}
 const cssFit=()=>{
  test(document.documentElement.scrollWidth<=innerWidth+1,'Page '+innerWidth+' overflows '+document.documentElement.scrollWidth)
  for(const item of document.querySelectorAll('button,td,th,#sets,#pairs,#pick,#hint,#banner,#caution,select')){
   if(!item.getBoundingClientRect().width||item.tagName==='SELECT')continue
   test(item.scrollWidth<=item.clientWidth+1,'Overflows '+item.id+' '+item.textContent+' '+item.scrollWidth+' > '+item.clientWidth)
  }
 }
 const button=(host,id)=>$(host).children[id]
 const key=k=>$('plot').dispatchEvent(new KeyboardEvent('keydown',{key:k,cancelable:true}))
 const set=s=>{$('seed').value=s;$('seed').dispatchEvent(new Event('change'));test(seed===s,'seed change')}
 let tried=0,marks=0,attempts=0,scoreOnly=0,dots=0,modes=0
 for(const mode of [false,true]){
 $(mode?'entrymode':'shootmode').click()
 test(territory===mode,'mode not switched')
 for(let i=0;i<ledger.batches.length;i++){
  const b=ledger.batches[i]
  button('group',i).click()
  test(seed==='all'&&arrangement===b.default,'Start of panel')
  for(const m of b.modes){
   if(!i){
    for(let j=0;j<3;j++)if(arrangement[j]!==m[j])button('sets',j).click()
   }else{
    if(i===1&&$('different').checked!==m.startsWith('11'))$('different').click()
    const e=$('sets').querySelector('[data-mode="'+m+'"]')
    test(e,m+' unavailable')
    e.click()
   }
   test(arrangement===m,'mode mismatch')
   modes++
   if(!$('layer').hidden&&!$('overlay').checked)$('overlay').click()
   const norm=i===1&&m.startsWith('11')?'110':b.default
   test($('layer').hidden===(norm===m),'ring availability')
   const base=b.seeds.reduce((v,s)=>v+valuesOf(b.games[s][norm]).length,0)
   test($('rings').children.length===(m===norm?0:base),m+' ring mismatch')
   test($('values').children.length===5,'values')
   test($('values').textContent.match(/swapped/g)?.length||m[2]==='0','missing exchange labels')
   $('params').open=true
   cssFit()
   $('params').open=false
   for(let j=0;j<b.seeds.length;j++){
     const s=b.seeds[j]
     const game=b.games[s][m]
     const row={...game,shots:valuesOf(game)}
     button('pairs',j).click()
     test($('emptyfloat').hidden===!!row.shots.length,'empty float '+s+' '+m)
     test(seed===s&&$('seed').value===s,'bad game')
     test($('marks').children.length===row.shots.length,'dots')
     test($('numbers').rows.length===7,'rows')
     const by=[0,1].map(team=>row.shots.filter(x=>x[0]===team).length)
     test(Number($('home').textContent)===by[0]&&Number($('away').textContent)===by[1],'color')
     for(const [n,items] of [game.passes,game.middle,readPair(game,true),game.third,game.box,readPair(game,false),game.goals].entries()){
       const cells=$('numbers').rows[n].cells
       test(Number(cells[1].textContent)===items[0]&&Number(cells[2].textContent)===items[1],'stats')
     }
     if(!territory&&row.other.length){test(!$('caution').textContent.includes('counted separately'),'goal label');scoreOnly+=row.other.length}
     if(row.shots.length){
       key('ArrowLeft')
       test(selected===row.shots.length-1,'left')
       key('ArrowRight')
       test(!selected,'right')
       key('Escape')
       test(selected===-1,'clear')
       row.shots.forEach((it,k)=>{
         const [t,n,at,x,y]=mode?[it[0],it[2],it[8],it[6],it[7]]:it
         if(mode)test($('links').childElementCount===2*row.shots.length,'paths')

         $('forward').click()
         const w=$('marks').children[k],place=$('pick').textContent
         test(Math.abs(+w.getAttribute('cx')-(550+x*10))<1e-6&&Math.abs(+w.getAttribute('cy')-(365+y*10))<1e-6,'marker')
         test(w.getAttribute('fill')===(t?'var(--a)':'var(--h)'),'team color')
         test(selected===k&&place.includes(' '+n+' '+ledger.rosters[t][n-1])&&place.includes(clock(at))&&place.includes(s),'actor')
         test($('cursor').children[0].getAttribute('cx')===w.getAttribute('cx'),'cursor')
         dots++
       })
       $('back').click()
       const c=$('marks').firstElementChild
       const pt=new DOMPoint(+c.getAttribute('cx'),+c.getAttribute('cy')).matrixTransform($('plot').getScreenCTM())
       $('plot').dispatchEvent(new MouseEvent('click',{clientX:pt.x,clientY:pt.y}))
       test(selected>=0,'no click')
       const hit=$('cursor').firstElementChild
       const dx=+hit.getAttribute('cx')-c.getAttribute('cx'),dy=+hit.getAttribute('cy')-c.getAttribute('cy')
       test(Math.hypot(dx,dy)<9,'far click')
       attempts++
     }else test($('forward').disabled&&$('back').disabled,'empty')
     if(!j||!row.shots.length)cssFit()
     tried++;marks+=row.shots.length
     button('pairs',j).click()
     test(seed==='all','toggle all')
   }
   set(b.seeds[0]);set('all')
  }
 }
 }
 $('reset').click()
 test(!territory,'reset wrong panel')
 test(seed==='all'&&group===0&&arrangement==='000'&&$('home').textContent==='7'&&$('away').textContent==='77'&&$('rings').childElementCount===0,'reset')
 console.log(JSON.stringify({width:innerWidth,modes,tried,dots,attempts,scoreOnly,marks}))
})()

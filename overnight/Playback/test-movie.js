window.addEventListener('load',async()=>{
 const check=b=>{if(!b)throw new Error('Playback check failed '+index)};
 const event=key=>new Promise((ok,no)=>{
  movie.addEventListener(key,ok,{once:true});
  movie.addEventListener('error',()=>no(new Error('video error '+movie.error?.code)),{once:true});
 });
 try{
  console.log('posters '+[...nav.querySelectorAll('img')].map(im=>im.naturalWidth).join(','));
  check(Array.from(nav.querySelectorAll("img")).every(im=>im.naturalWidth>0));
  check(document.documentElement.scrollWidth<=window.innerWidth+1);
  for(const i of LIST){
   const ready=event('playing');
   if(i===0)watch.click();
   else nav.children[i].click();
   await ready;
   check(!movie.paused&&movie.readyState>=2&&Math.abs(movie.duration-films[i].seconds)<.01&&index===i&&!movie.error);
   check(movie.videoWidth>0&&movie.videoHeight>0);
   $('rate').value='0.5';$('rate').dispatchEvent(new Event('change'));check(movie.playbackRate===0.5);
   console.log('playing '+films[i].id+' '+[movie.duration,movie.videoWidth,movie.playbackRate].join(' '));
   const t=[];
   for(const [k,b] of [...cues.children].entries()){
    const jumped=event("seeked");
    b.click();await jumped;
    check(movie.paused&&Math.abs(movie.currentTime-films[i].cues[k][0])<.02&&!movie.error);
    t.push(movie.currentTime.toFixed(3));
   }
   console.log('seeked '+films[i].id+' '+t.join(' '));
  }
  console.log('All passed');
 }catch(e){console.error(e.name+' '+e.message)}
});

window.addEventListener("load",async()=>{
 const end=INPUT;
 const log=(e)=>console.log([e,index,movie.duration,movie.currentTime,movie.readyState,movie.videoWidth,movie.paused,movie.error?.code].join(" "));
 const ready=()=>new Promise(ok=>movie.addEventListener("playing",ok,{once:true}));
 const open=ready();
 $("rate").value="1.5";
 if(!end)watch.click();else nav.children[4].click();
 await open;
 log("playing");
 const second=new Promise(ok=>movie.addEventListener("playing",()=>{if(index===(end?5:1))ok()}));
 movie.currentTime=movie.duration-.03;
 await second;
 if(index===(end?5:1)&&!movie.error)log("advanced");
 else log("waiting");
});

window.addEventListener("load",async()=>{
 const testList=INPUT;
 const inspect=()=>new Promise((ok,no)=>{
  const ob=new MutationObserver(()=>{
   const f=lab.querySelector("iframe");
   if(f){
    ob.disconnect();
    f.addEventListener('load',()=>ok(true),{once:true});
   }else if(lab.querySelector('button')){ob.disconnect();ok(false)}
  });
  ob.observe(lab,{childList:true});
 });
 try{
  console.log("labs "+pages.length+" unique "+new Set(pages.map(r=>r[0])).size+" all present "+pages.every(r=>guide.labs[r[0]]));
  for(const idx of testList){
   const loaded=inspect();
   const link=idx<9?$("plans").children[idx]:$("models").children[idx-9];
   link.click();
   const framed=await loaded;
   if(!room.open)throw Error("closed");
   if(framed){
    const s=lab.querySelector('iframe').srcdoc;
    if(!(s.includes("<script")||(s.includes("<input")&&s.includes("<svg")&&s.includes("data:image/"))))throw Error("missing interactive content");
    console.log("opened "+idx+" "+s.length+" "+$("labTitle").textContent);
   }
   else{
    const btn=lab.querySelector('button');
    if(idx<9||!btn)throw Error("missing view");
    if(idx===15){
      const ready=inspect();
      btn.click();
      if(!await ready||$("labTitle").textContent!==pages[1][1])throw Error("tactical fallback");
    }else{
     btn.click();
     if(room.open||index!==pages[idx][3])throw Error("movie fallback");
    }
    console.log("alternative "+idx+" "+btn.textContent);
   }
   if(idx===testList[testList.length-1] && framed)break;
   if(room.open)$("back").click();
   if(room.open||lab.children.length)throw Error("cleanup");
  }
  console.log("verified "+testList.join(" "));
 }catch(e){console.error("failed "+e.message)}
})

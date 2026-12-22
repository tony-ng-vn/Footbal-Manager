const pages=[
 ["paired/Watch a reception.html","Compare two receptions","Watch a simulated pass alongside real Metrica Sports tracking."],
 ["manager/One instruction.html","Change a team instruction","See three plays with the opposing team held constant."],
 ["keeper/Second touch.html","Follow the keeper","Watch which way the ball travels after another touch."],
 ["body/replay.html","Recover after contact","Compare recovery, a missed touch and a fall in the balance model."],
 ["Shot map.html","See who gets to shoot","Compare chances and midfield entries across 100 matches."],
 ["The pass to 7.html","Track number 7","Watch one pass from the sideline and from the receiver."],
 ["One decision later.html","Move one decision","Step through two versions of the same passage."],
 ["gap/Where is the boot.html","Check the boot","Compare the recorded contact with an unassisted stride."],
 ["feet/follow-through/inspection.html","Follow both feet","Inspect the paths of the feet through the strike."],
 ["candidate/Player Lab.html","Inspect the match player","Switch between Red 9 and Blue 10 in the corrected match.",0],
 ["live/Play the duel.html","Race for a pass","Change the starting positions and see who reaches the ball.",1],
 ["skinned/Two-foot lab.html","Try both feet","Compare a moving strike and a missed pass.",2],
 ["skinned/release/Stance.html","Inspect the stance","Look at two ways of drawing the same foot movement.",3],
 ["watch/relay/First time.html","Attempt a first-time pass","Follow Red 3 and Blue 6 as they try to play early.",4],
 ["watch/Player Lab.html","Watch the original match","Follow the same players before the corrections.",5],
 ["choice/See the decision.html","Compare a manager decision","See how an instruction changes the first contact.",-1],
 ["live/surface/Inspect the pass.html","Find the contact point","Move an opponent and see which part of the boot reaches the pass.",1],
 ["duel/First touch.html","Inspect the interception","Watch the incoming ball in two runs from the same start.",1]
];
const room=$("room"),lab=$("lab");
let ticket=0,glOK=null;
function canRender(){
 if(glOK===null){
  try{
   const canvas=document.createElement("canvas");
   const g=canvas.getContext("webgl2");
   glOK=!!g;
   g?.getExtension("WEBGL_lose_context")?.loseContext();
  }catch{glOK=false}
 }
 return glOK;
}
function closeLab(){
 ticket++;
 lab.replaceChildren();
 if(room.open)room.close();
}
$("back").onclick=closeLab;
room.addEventListener("cancel",e=>{e.preventDefault();closeLab()});
function message(text){
 const p=document.createElement("p");
 p.textContent=text;
 lab.replaceChildren(p);
}
function fallback(target,reason){
 const action=target===-1?"Open the tactical view":"Play "+films[target].tab.toLowerCase();
 message(reason+" Open this file in a browser with WebGL 2 to use the 3D controls. You can also watch the corresponding example below.");
 const b=document.createElement("button");
 b.textContent=action;
 b.style.cssText="padding:12px 16px;background:#d9f786;color:#142405;border-radius:8px;font-weight:650";
 b.onclick=()=>{
  closeLab();
  if(target===-1)openLab(1);
  else {choose(target,true);movie.scrollIntoView({block:"center"})}
 };
 lab.append(b);
}
async function openLab(i){
 const [key,title,,alt]=pages[i];
 generation++;movie.pause();
 const token=++ticket;
 $("labTitle").textContent=title;
 message("Opening "+title+"...");
 if(!room.open)room.showModal();
 if(alt!==undefined&&!canRender())return fallback(alt,"This preview cannot display 3D graphics.");
 try{
  const data=atob(guide.labs[key]),bytes=new Uint8Array(data.length);
  for(let p=0;p<bytes.length;p++)bytes[p]=data.charCodeAt(p);
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  const doc=await new Response(stream).text();
  if(token!==ticket||!room.open)return;
  const frame=document.createElement("iframe");
  frame.title=title;
  frame.setAttribute("sandbox","allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox");
  frame.setAttribute("allow","fullscreen");
  frame.referrerPolicy="no-referrer";
  frame.srcdoc=doc;
  lab.replaceChildren(frame);
 }catch{
  if(token!==ticket)return;
  if(alt!==undefined)fallback(alt,"This viewer could not unpack the replay.");
  else message("This viewer could not unpack the page. Open Football.html in a recent Safari or Chrome browser.");
 }
}
function openButton(i,brief=false){
 const [,title,desc]=pages[i],b=document.createElement("button");
 b.textContent=title;
 if(!brief){const d=document.createElement("span");d.textContent=desc;b.append(d)}
 b.onclick=()=>openLab(i);
 return b;
}
for(let i=0;i<pages.length;i++)$(i<9?"plans":"models").append(openButton(i));
const options={match:[0,9,2],duel:[16,10,17],kick:[8,11],stance:[7,12],turn:[1,13,6],stock:[5,14]};
function showLabs(f){$("related").replaceChildren(...options[f.id].map(n=>openButton(n,true)))}

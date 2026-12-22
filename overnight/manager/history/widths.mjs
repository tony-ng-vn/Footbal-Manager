import {readFileSync} from 'node:fs'
const path=process.cwd()+'/'+process.env.M
const {camera,drawPitch}=await import(path+'/pitch.mjs')
const {openPlay}=await import(path+'/playback.mjs')
const play=openPlay(JSON.parse(readFileSync(process.env.O+'/working.tmp'))[0])
const failures={}
for(let x=142; x<=566; x++){
  const y=x<323? Math.round(Math.min(240,Math.max(177,(x*2+35)*.51))) : x<383?222:Math.round(Math.max(235,x*.5))
  for(const [j,s] of play.sides.entries()){
    const svg=drawPitch(play,s,play.choice,'focus',x,y,camera(play,play.choice,'focus',x,y))
    const labels=[...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(m=>m[1])
    const target = x<285 ? (j?'H8':'H2') : (j?'H8 Beck':'H2 Reed')
    for (const name of [target,'Sol','Dale'])
      if(!labels.some(label=>label.includes(name))) (failures[name]??=[]).push(x)
    if(x===176 && !j) console.log(x,y,svg.split('stroke-dasharray="6 5"').at(-1))
  }
}
for(const k in failures) console.log(k,failures[k].length,failures[k].slice(0,10),failures[k].slice(-10))
console.log('Inspected',425*2,'panels.')

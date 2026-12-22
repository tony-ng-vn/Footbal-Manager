import {readFileSync} from 'node:fs'
const path=process.cwd()+'/'+process.env.M
const {camera,drawPitch}=await import(path+'/pitch.mjs')
const {openPlay,snapshot}=await import(path+'/playback.mjs')
const html = readFileSync(process.argv[2]+'/One instruction.html','utf8')
const clips = JSON.parse(html.split('<script id="recording" type="application/json">')[1].split('</script>')[0])
const failures={}, caps=[]
let total=0
for(const [i,clip] of clips.entries()){
  const p=openPlay(clip)
  for(const [j,s] of p.sides.entries()){
    const q=snapshot(p,s,p.choice,true)
    const f=s.contacts.filter(e=>e.decisionTick>=p.first.intent).slice(0,2)
    console.log([i,j,q.view.action,q.view.reason].join(' '), 'shots', f.map(e=>[e.time,e.player,e.action,e.kind,+e.speed.toFixed(3)]))
    for(const hit of f){
      const id=hit.player
      const name=p.roster.find(q=>q.id===id).name.split(' ').at(-1)
      const k=p.roster.findIndex(q=>q.id===id)
      const scene=snapshot(p,s,hit.time)
      const gap=Math.hypot(scene.ball.x-scene.players[k].x,scene.ball.y-scene.players[k].y)
      caps.push({name,gap})
      for(let x=142;x<=566;x+=3){
        const y=x<323? Math.round(Math.min(240,Math.max(177,(x*2+35)*.51))) : x<383?222:Math.round(Math.max(235,x*.5))
        const svg=drawPitch(p,s,hit.time,'focus',x,y,camera(p,hit.time,'focus',x,y))
        total++
        for(const [feature,pattern] of [['player','data-runner="'+id+'"'],['name','>'+name+'</text>']]){
          if(!svg.includes(pattern)) (failures[i+' '+j+' '+name+' '+feature]??=[]).push(x)
        }
      }
    }
  }
}
console.log('Body to ball distances at last real step',caps)
console.log('Inspected',total,'panels.')
for(const k in failures) console.log(k,failures[k].length,failures[k].slice(0,6),failures[k].slice(-6))

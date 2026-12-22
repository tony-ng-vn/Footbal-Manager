import {readFileSync} from 'node:fs'
const path=process.cwd()+'/'+process.env.M
const {camera,drawPitch}=await import(path+'/pitch.mjs')
const {openPlay,snapshot}=await import(path+'/playback.mjs')
const p=openPlay(JSON.parse(readFileSync(process.env.O+'/working.tmp'))[2]),s=p.sides[0]
const e=s.contacts.find(e=>e.player==='away-2'&&e.time>p.choice)
const x=142,y=177
const cam=camera(p,e.time,'focus',x,y)
const svg=drawPitch(p,s,e.time,'focus',x,y,cam)
console.log(svg.split('<g data-runner').slice(1).map(part=>[part.slice(1,9),part.match(/cx="(.*?)" cy="(.*?)"/)?.slice(1,3)]))
console.log(svg.split('</g>').at(-2).slice(-650))

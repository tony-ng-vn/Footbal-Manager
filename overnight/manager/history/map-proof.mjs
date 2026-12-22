import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const sharp=createRequire(process.env.HOME+'/Desktop/Footbal-Manager/package.json')('sharp')
sharp.cache(false)
sharp.concurrency(1)
const path=process.cwd()+'/'+process.env.M
const {camera,drawPitch}=await import(path+'/pitch.mjs')
const {openPlay}=await import(path+'/playback.mjs')
const plays=JSON.parse(readFileSync(process.env.O+'/working.tmp')).map(openPlay)
const first=plays[0]
const gallery=[
  [first,first.choice,'focus'],
  [first,10.903850262852723,'focus'],
  [first,first.choice,'private'],
  [first,first.choice,'full'],
  [plays[1],plays[1].choice,'focus'],
  [plays[2],plays[2].choice,'focus'],
  [plays[2],7.248727642,'focus']
]
const x=Number(process.argv[2]??545),y=Number(process.argv[3]??276)
const panels=[]
const samples=[]
for (const [i,[p,t,m]] of gallery.entries()){
  const cam=camera(p,t,m,x,y)
  for(const [j,s] of p.sides.entries()){
    const svg=drawPitch(p,s,t,m,x,y,cam)
    assert(!/(NaN|Infinity|undefined)/.test(svg))
    panels.push({input:Buffer.from(svg),top:i*(y+4),left:j*(x+4)})
    samples.push({clip:p.name,mode:m,half:j,clock:t,names:Array.from(svg.matchAll(/<text [^>]*>([^<]*[a-z][^<]*)<\/text>/g),a=>a[1]).join(' '),players:svg.split('data-runner=').length-1})
  }
}
await sharp({create:{width:x*2+4,height:gallery.length*(y+4),channels:3,background:'#faf9f5'}}).composite(panels).png({compressionLevel:2}).toFile(process.env.O+'/maps'+x+'.png')
console.log(x,y,'map-only CPU samples',samples)

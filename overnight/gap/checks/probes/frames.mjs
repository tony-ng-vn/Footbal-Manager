// Use the admitted mesh cache only to work on the diagnostic.
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const source=pathToFileURL(process.env.S+'/')
const {draw}=await import(new URL('draw.mjs',source))
const {certify}=await import(new URL('projection.mjs',source))
const {readRaw}=await import(new URL('geometry.mjs',source))
const d=readRaw(process.env.G+'/work.gz')
const report=certify(d)
let html='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Scale proof</title><style>body{margin:0}main{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}figure{margin:0}img{display:block;width:100%;background:#e3efeb}figcaption{font:16px system-ui}</style></head><body><main>'
for(const mode of ['stock','gait','noEvents']) {
  const image=draw(d,mode)
  writeFileSync(process.env.G+'/checks/'+mode+'.png',image,{flag:'wx'})
  console.log(mode,image.length,'bytes',report.states[mode].actualGapMm)
  html+='<figure><img src="data:image/png;base64,'+image.toString('base64')+'"><figcaption>'+mode+' / '+report.states[mode].actualGapMm+' mm</figcaption></figure>'
}
writeFileSync(process.env.G+'/scale-proof.html',html+'</main></body></html>',{flag:'wx'})

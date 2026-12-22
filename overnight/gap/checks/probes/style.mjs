import {pathToFileURL} from 'node:url'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
const source=pathToFileURL(process.env.S+'/')
const {html}=await import(new URL('page.mjs',source))
const {readRaw}=await import(new URL('geometry.mjs',source))
const dir=process.env.G+'/'
const d=readRaw(dir+'work.gz')
const images=Object.fromEntries(['stock','noEvents','gait'].map(k=>[k,read(dir+'checks/'+k+'.png')]))
const page=html(d,images)
write(dir+'draft.html',page)
write(dir+'empty.html',page.replace('id="stride" checked','id="stride"').replace('id="empty"','id="empty" checked'))
write(dir+'details.html',page.replace('<details>','<details open>'))
console.log('Draft',page.length)
write(dir+'clear.html',page.replace('id="guides" checked','id="guides"'))

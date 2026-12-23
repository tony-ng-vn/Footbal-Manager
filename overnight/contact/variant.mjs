import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
const {O,MODE}=process.env
if(!['wave','fallback','joint'].includes(MODE))throw Error('invalid variant')
const dir='/research/phase1/contact/'
registerHooks({
 load(url,c,next){
  if(!url.includes(dir)||!url.endsWith('.mjs'))return next(url,c)
  const file=url.split('/').at(-1)
  let source=readFileSync(O+'/joint-source/'+file,'utf8')
  if(file==='impulse.mjs'&&MODE!=='joint'){
   const extension=readFileSync(O+'/wave-code.txt','utf8').replace('TRIAL_FALLBACK',String(MODE==='fallback'))
   source=source.replace("return { name:'pitch',","return { name:'pitch', limit:e,")
    .replace('export function resolve(',extension+'\nexport function resolve(')
    .replace('const solution = recoil(incident,surfaces)','const solution = sequence(incident,surfaces)')
  }
  return {format:'module',source,shortCircuit:true}
 }
})

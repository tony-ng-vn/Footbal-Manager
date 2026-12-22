import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
const {O}=process.env
registerHooks({load(url,c,next){
 if(!url.includes('/research/phase1/contact/')||!url.endsWith('.mjs'))return next(url,c)
 let s=readFileSync(O+'/ordered-source/'+url.split('/').at(-1),'utf8')
 if(url.endsWith('/impulse.mjs')){
  s=s.replace('  for (let i=1; i<=256; i++) {',`  const normalOnly=normals(rows,relative)
  if(!normalOnly)return 'incompatible normals'
  for(const [i,r] of rows.entries())r.limit=Math.min(r.limit,normalOnly[i]*r.c.friction)
  for (let i=1; i<=256; i++) {`)
  if(!s.includes('const normalOnly='))throw Error('not patched')
 }
 return {format:'module',source:s,shortCircuit:true}
}})

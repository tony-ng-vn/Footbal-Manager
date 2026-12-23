import {resolve} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
export const {O,P}=process.env
export const load=x=>JSON.parse(readFileSync(resolve(P,x)))
export const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const from=x=>import(resolve('research/phase1/'+x+'.mjs'))
export const physics=x=>import(resolve('src/physics/'+x+'.ts'))
export const lines=x=>gunzipSync(readFileSync(resolve(P,x+'.jsonl.gz'))).toString().trim().split('\n').map(x=>JSON.parse(x))
export function save(path,data){
  if(!path)return
  const s=JSON.stringify(data)+'\n'
  writeFileSync(path,path.endsWith('.gz')?gzipSync(s):s,{flag:'wx'})
}
export const names=['segments','edge-segments']
export const vec=v=>[v.x,v.y,v.z]
export const dist=(v,w)=>Math.hypot(v.x-w.x,v.y-w.y,v.z-w.z)
export const dir=(u,v)=>Math.atan2(Math.abs(u.x*v.y-u.y*v.x),u.x*v.x+u.y*v.y)*180/Math.PI

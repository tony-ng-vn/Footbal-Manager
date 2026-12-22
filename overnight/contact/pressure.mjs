import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
const {O}=process.env
const sourceText=name=>readFileSync(O+'/'+name,'utf8')
registerHooks({
 load(url,c,next){
  if(!url.includes('/research/phase1/contact/')||!url.endsWith('.mjs'))return next(url,c)
  let s=sourceText('joint-source/'+url.split('/').at(-1))
  if(url.endsWith('impulse.mjs')){
    const wave=sourceText('wave-code.txt')
    let code=wave.slice(0,wave.indexOf('  const impulse=floor'))+
`  const fault=project(b,contacts,'support',iterations)
  if(fault)return {fault,contacts,iterations,outgoing:null}
  floor.induced=true
  return {contacts,iterations,outgoing:b}
}
`
    s=s.replace("return { name:'pitch',","return { name:'pitch', limit:e,")
       .replace('export function resolve(',sourceText('pressure-code.txt')+'\n'+code+'\nexport function resolve(')
       .replace('const solution = recoil(incident,surfaces)','const solution = sequence(incident,surfaces)')
    s=s.slice(0,s.indexOf('  if (driven.some('))+
`  const error=project(b,driven,'bearing',iterations)
  if(error)return {fault:'driver '+error,contacts,driven,iterations,outgoing:null}
`+s.slice(s.indexOf('  let motorWork'))
    s=s.replace('c.release,c.support]','c.release,c.support,c.supportInduced]')
    s=s.replace('const bearing = driven[i].bearing',`const {bearing,bearingInduced}=driven[i]
    c.bearingInduced=bearingInduced
    const applied=[bearing,bearingInduced].filter(Boolean)
    const sum=applied.reduce((v,p)=>add(v,p.impulse),zero)`)
     .replace('bearing ? dot(c.velocity,bearing.impulse) : 0','dot(c.velocity,sum)')
     .replace('bearing ? norm(bearing.impulse) : 0','applied.reduce((v,p)=>v+norm(p.impulse),0)')
     .replace('if (bearing) phases.push(bearing)','phases.push(...applied)')
  }
  return {format:'module',source:s,shortCircuit:true}
 }
})

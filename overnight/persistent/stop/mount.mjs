// Redirect only the selected scratch files. No writes to src, tests or other worktrees.
import {registerHooks} from 'node:module'
import {readFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
import assert from 'node:assert/strict'
const arm=process.env.ARM??'work'
assert(/^[a-z0-9-]+$/.test(arm))
const root='artifacts/phase1/persistent/'+(['verified','reference','both','solver'].includes(arm)?'':'stop/')+arm+'/'
const C=process.env.C
const u=p=>pathToFileURL(p).href
const code=p=>readFileSync(p,'utf8')
const fmt=(source,format='module-typescript')=>({source,format,shortCircuit:true})
const manifest=JSON.parse(code(C+'/PATCHES.json'))
const runtime=new Map()
for(const path of ['src/small-match/ankle.ts','src/physics/strike.ts','src/physics/motion.ts','src/small-match/turf.ts']){
 if(existsSync(root+path))runtime.set(u(path),code(root+path))
}
for(const file of ['compression','contact','frame','pressure','sweep','support','stop']){
  const p='src/small-match/rules/'+file+'.ts'
  if(existsSync(root+p)){
    let s=code(root+p)
    if(manifest.arms[arm]?.files) assert.equal(hash('sha256',s),manifest.arms[arm].files[p])
    // Uniform constitutive challenges only, never per scenario.
    if(file==='compression'&&process.env.LAB_E){
      const e=+process.env.LAB_E;assert([.315,1,.3].includes(e))
      assert(s.includes('rebound: .31, friction: .08'))
      s=s.replace('rebound: .31, friction: .08','rebound: '+e+', friction: .08')
    }
    if(file==='pressure'&&process.env.LAB_T){
      const t=+process.env.LAB_T;assert([.006,.012].includes(t))
      assert(s.includes('Math.PI / .009'));s=s.replace('Math.PI / .009','Math.PI / '+t)
    }
    if(file==='pressure'&&process.env.LAB_G){
      const g=+process.env.LAB_G;assert([.001,.004,0].includes(g))
      assert(s.includes('frequency * give'));s=s.replace('frequency * give','frequency * '+g)
    }
    runtime.set(u(p),s)
  }
}
const src=p=>runtime.get(u('src/small-match/rules/'+p+'.ts'))
assert(src('compression')&&src('contact'))
const swap=(s,a,b)=>{assert.equal(s.split(a).length,2,'hook '+a);return s.replace(a,()=>b)}
const script=(path)=>code(C+'/'+path+'.mjs')
const lab=u(C+'/lab.mjs'),trace=u(C+'/caller/trace.mjs')
registerHooks({
  resolve(spec,ctx,next) {
    if(runtime.has(spec))return {shortCircuit:true,url:spec}
    if(ctx.parentURL?.startsWith(u('artifacts/phase1/persistent/'))&&ctx.parentURL.includes('/tests/'))
      ctx={...ctx,parentURL:u('tests/'+ctx.parentURL.split('/').at(-1))}
    if(spec.startsWith('.')&&ctx.parentURL){
      const url=new URL(spec,ctx.parentURL).href
      if(runtime.has(url))return {shortCircuit:true,url}
    }
    return next(spec,ctx)
  },
  load(id,ctx,next){
    if(runtime.has(id))return fmt(runtime.get(id))
    if(id===lab){
      let s=script('lab')
      s=swap(s,s.split('\n').find(l=>l.startsWith('export const source=')),'export const source='+JSON.stringify(src('compression')))
      return fmt(s,'module')
    }
    if(id===trace){
      let s=script('caller/trace')
      for(const [k,v] of [['newCaller',!['reference','solver','solver-only'].includes(arm)],['export const caller',src('contact')],['export const variant',arm]]){
        const line=s.split('\n').find(l=>l.startsWith((k==='newCaller'?'const ':'')+k+'='))
        s=swap(s,line,line.split('=')[0]+'='+JSON.stringify(v))
      }
      s=swap(s,"read('../ball/support/'+name+'.json')","read('./caller/tapes/'+name+'.json')")
      return fmt(s,'module')
    }
    return next(id,ctx)
  }
})

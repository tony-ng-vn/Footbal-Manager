// Mount a scratch caller and its test at normal repository URLs in this Node process only.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const root='artifacts/phase1/compression/caller/'
const c='src/small-match/rules/contact.ts',p='src/small-match/rules/compression.ts'
const test='tests/support-reentry.test.ts'
const url=p=>pathToFileURL(p).href
const format=source=>({shortCircuit:true,format:'module-typescript',source})
const route=process.env.CALLER??'original'
assert(['original','new'].includes(route))
const code=route==='new'?readFileSync(root+c,'utf8'):null
const base=process.env.REFERENCE==='1'?execFileSync('git',['show','fa0d8af952a83b95c6d4e3617247448be6d6aa90:'+p],{encoding:'utf8'}):null
registerHooks({
  resolve(spec,ctx,next){
    if(ctx.parentURL===url(root+test))return next(spec,{...ctx,parentURL:url(test)})
    return next(spec,ctx)
  },
  load(id,ctx,next){
    if(id===url(c)&&code)return format(code)
    if(id===url(p)&&base)return format(base)
    return next(id,ctx)
  }
})

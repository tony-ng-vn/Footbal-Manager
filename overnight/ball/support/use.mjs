// Preload the selected sources for ordinary Node checks without trace hooks.
import {registerHooks} from 'node:module'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const url=s=>pathToFileURL(s).href
const path='src/small-match/rules/contact.ts',ankle='src/small-match/ankle.ts'
const values=new Map([[url(path),readFileSync(new URL('versions/'+process.env.MODEL+'/contact.ts',import.meta.url),'utf8')],
  [url(ankle),readFileSync(new URL('versions/'+process.env.MODEL+'/ankle.ts',import.meta.url),'utf8')]])
registerHooks({load(key,ctx,next){
 if(values.has(key))return {shortCircuit:true,source:values.get(key),format:'module-typescript'}
 return next(key,ctx)
}})

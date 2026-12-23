// Node requires its ESM resolver to find even an already evaluated module
// when the stock observer first adds its read-only tap imports at runtime.
// Return the same URL that the pinned archive loader put in the module cache.
// Supply no source. If it is not already loaded Node must still fail.
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const url=name=>pathToFileURL(resolve(name)).href
const observer=url('research/phase1/transfer/observe.mjs')
const engines=['src/small-match/engine.ts','src/small-match/rules/contact.ts'].map(p=>url(p)+'?read-transfer')
registerHooks({
  resolve(name,ctx,next) {
    if (name===observer && engines.includes(ctx.parentURL))
      return {url:observer,format:'module',shortCircuit:true}
    return next(name,ctx)
  },
})

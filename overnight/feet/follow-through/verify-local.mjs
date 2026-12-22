// Local evidence only. Resolve the same installed Three.js package without creating a link in the review checkout.
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const installed = pathToFileURL('$REPO/package.json').href
process.chdir('$EXPERIMENT_CHECKOUT')
registerHooks({
  resolve(specifier, context, next) {
    const shared = specifier === 'three' || specifier.startsWith('three/')
    return next(specifier, shared ? { ...context, parentURL: installed } : context)
  }
})
await import('./verify.mjs')

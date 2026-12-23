import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const installed = pathToFileURL('$REPO/package.json').href
registerHooks({
  resolve(s, context, next) {
    return next(s, s === 'three' || s.startsWith('three/') ? {...context, parentURL: installed} : context)
  }
})

import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
const parentURL=pathToFileURL(process.env.TRANSFER_PACKAGE).href
registerHooks({resolve(name,ctx,next) {
 return next(name,name==='three'||name.startsWith('three/')?{...ctx,parentURL}:ctx)
}})

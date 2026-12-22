import './recovery.mjs'
import {registerHooks} from 'node:module'
registerHooks({
 load(url,c,next){
   const r=next(url,c)
   if(!url.endsWith('phase1/contact/impulse.mjs'))return r
   let s=r.source.toString()
   s=s.replace('const budget = phase',`const loading = Math.max(0,-(c.bearing?.before??0),-(c.bearingInduced?.before??0))
    const response = c.limit===undefined ? c.restitution : loading*c.limit<SETTLE_SPEED ? 0 : c.limit
    const budget = phase`).replace('stored*c.restitution**2','stored*response**2')
   if(!s.includes('stored*response**2'))throw Error('unapplied check')
   return {...r,source:s}
 }
})

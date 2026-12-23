import {from,physics,dir,dist} from './lib.mjs'
const {advance}=await physics('motion')
const {turf}=await from('feet/feet')
export function effect(h,actor,d) {
 if(!d.d.matched)return null
 const orig=d.old.hits[0],now=d.now.hits[0]
 if(h.time!==orig.time||dist(h.outgoing.velocity,orig.exit)>1e-10)throw Error('first contact mismatch')
 const b=structuredClone(h.outgoing)
 const grounded=b.position.z===0,pressed=grounded&&b.velocity.z<0
 if(pressed)advance(b,turf,1e-9)
 const c=Math.cos(actor.angle),s=Math.sin(actor.angle)
 function forward(v){
   const x=c*v.x+s*v.y,y=c*v.y-s*v.x
   return c*h.velocity.x+s*h.velocity.y>=3&&x>=3&&x>Math.abs(y)
 }
 // Threshold flags are the unchanged physical transfer gates on the same foot.
 if(forward(orig.exit)!==orig.forward)throw Error('gate mismatch')
 return {grounded,pressed,raw:orig.forward,post:forward(b.velocity),candidate:now.forward,
   deg:dir(b.velocity,now.exit),rawDeg:dir(orig.exit,now.exit),oldPost:b.velocity,
   upward:b.velocity.z,vertical:now.exit.z-b.velocity.z}
}

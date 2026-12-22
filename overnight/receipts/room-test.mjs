import assert from 'node:assert/strict'
import {target} from './room-geometry.mjs'
const pitch={length:105,width:68}
for(const a of [0,Math.PI,.74,-1.7]){
 const [ux,uy]=[Math.cos(a),Math.sin(a)]
 for(const distance of [2,8,10]){
    const p={x:3,y:2}
    const ball={x:p.x-ux*distance+uy*.7,y:p.y-uy*distance-ux*.7,vx:ux*9,vy:uy*9}
    const m=target(p,ball,pitch)
    assert.equal(m.kind,'regular')
    assert.ok(Math.abs(m.along+.11+.75*((distance-.61)/9)**2)<1e-9)
    assert.ok(m.along<0)
 }
}
assert.equal(target({x:0,y:0},{x:-5,y:0,vx:2,vy:0},pitch).kind,'stopped')
const past=target({x:0,y:0},{x:-.41,y:0,vx:7,vy:0},pitch)
assert.ok(past.along>0 && past.kind==='passed')
assert.equal(target({x:0,y:34},{x:-5,y:35,vx:6,vy:0},pitch).kind,'clipped')
console.log('Projection, orientation, stopped, past and clipped cases passed.')

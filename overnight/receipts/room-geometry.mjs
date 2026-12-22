// Independent reconstruction of the stock "let it come" destination using the ball an athlete believes in.
// No game imports. Constants here check only fa0d8af, and are not used by simulation.
export function target(p,b,pitch) {
 const speed=Math.hypot(b.vx,b.vy)
 if(!(speed>1.5))throw Error('outside the receive branch')
 const dx=b.vx/speed, dy=b.vy/speed
 const gap=dx*(p.x-b.x)+dy*(p.y-b.y)-.61, t=Math.max(0,gap/speed)
 const run=t>speed/1.5 ? speed*speed/3 : speed*t-.75*t*t
 const sx=b.x+(run+.5)*dx,sy=b.y+(run+.5)*dy
 const x=Math.max(-pitch.length/2,Math.min(pitch.length/2,sx))
 const y=Math.max(-pitch.width/2,Math.min(pitch.width/2,sy))
 const kind=x!==sx||y!==sy?'clipped':gap<=0?'passed':t>speed/1.5?'stopped':'regular'
 return {x,y,along:dx*(x-p.x)+dy*(y-p.y),dx,dy,kind,t,speed,gap}
}

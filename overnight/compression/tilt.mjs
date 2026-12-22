import {direct,ball,foot,v,scale,dot} from './lab.mjs'
const {coupled}=await direct()
for(const [x,y] of [[.8,.6],[.6,.8],[5/13,12/13],[Math.cos(.4),Math.sin(.4)],[Math.cos(.7),Math.sin(.7)]]) {
  const n=v(x,y)
  for(const k of [-1,1]) {
    const c=[foot(0,n,scale(n,3),true),foot(1,scale(v(-y,x),k),v())]
    console.log(x,y,k,dot(coupled(ball(),c).ball.velocity,n))
  }
}

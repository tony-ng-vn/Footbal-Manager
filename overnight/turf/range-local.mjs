import { advance as match } from './src/small-match/turf.ts'
import { advance as lab } from './src/physics/motion.ts'
import { impact } from './src/physics/strike.ts'
import { passTime, passSwing } from './src/small-match/perception/reach.ts'
let zero=()=>({x:0,y:0,z:0})
for(let surface of ['dry','slick','slow'])for(let [tag,fn] of [['match',match],['lab',lab]])for(let rolling of [true,false]){
 let b={position:zero(),velocity:zero(),spin:zero()},s=passSwing(40)
 if (rolling) {b.velocity.x=15;b.spin.y=15/.11}
 else impact(b,{...zero(),x:s},{...zero(),x:1})
 let n=0,t=0,V=b.velocity.x
 while(b.velocity.x>0&&n<2400){fn(b,{wind:zero(),surface});n++;if(!t&&b.position.x>=30)t=n/120}
 console.log(surface,tag,rolling?'roll':'kick',V,b.position.x,n/120,t,passTime(30,s),passTime(40,s))
}

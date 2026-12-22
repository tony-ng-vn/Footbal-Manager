import {roll} from './src/small-match/perception/sight.ts'
import {intercept} from './src/small-match/player.ts'
import {regulation} from './src/eleven/formation.ts'
const seen = new Set()
for (let n=1;n<=150;n++) {
 const vx=n/100,ball={x:0,y:0,vx,vy:0,age:0}, stop=vx/1.5
 const p=roll(ball,stop)
 if(p.vx && !seen.has(Math.sign(p.vx))){
  seen.add(Math.sign(p.vx))
  const me={id:'a',number:2,team:0,x:-5,y:0,vx:0,vy:0,facing:0}
  console.log(ball,stop,p,intercept(me,ball,regulation))
 }
}

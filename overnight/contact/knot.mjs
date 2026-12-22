import {from} from './lib.mjs'
const {solver}=await from('contact/step')
const {interval,events}=solver()
const m=(x,dx)=>({id:'one',a:{boots:[{heel:v(5),toe:v(x,.11)}]},b:{boots:[{heel:v(5),toe:v(x+dx,.11)}]}})
function v(x=0,z=0){return {x,y:0,z}}
const hits=[]
const u=interval(0,{position:v(),velocity:v(),spin:v()},[m(-.19,.025)],hits)
const w=interval(1,u.ball,[m(-.165,8/120)],hits)
console.log(JSON.stringify({one:u,two:w,hits}))

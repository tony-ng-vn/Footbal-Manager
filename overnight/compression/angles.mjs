import {direct,version,ball,foot,v,r,m,M,scale,add,sub,length,dot,audit,material,impact,unit,rng,sha} from './lab.mjs'
const {coupled}=await direct()
const first=+process.argv[3],count=+process.argv[4]
const kinds={}
for(let seed=first;seed<first+count;seed++) {
  const random=rng(seed)
  const a=2*Math.PI*random(),n=v(Math.cos(a),Math.sin(a)),t=v(-n.y,n.x)
  const speed=.2+11*random()
  const hit=foot(0,n,scale(n,speed),true)
  const exact=ball()
  impact(exact,hit.foot,n)
  const cmp=speed*M/(M+m)
  const before=ball()
  for(const [what,c] of [
    ['tangent',foot(1,t,v())],
    ['rotatedReverseTangent',foot(1,scale(t,-1),v())],
    ['faster',foot(1,scale(n,-1),scale(n,speed*2))],
    ['trailing',foot(1,n,scale(n,cmp*.95))],
    ['tiny',foot(1,t,scale(t,1e-13))],
    ['receding',foot(1,t,scale(t,-.000001))],
  ]) {
    const row=kinds[what]??={n:0,maxError:0,maxSpin:0,maxLoad:0,fail:0}
    const out=coupled(before,[hit,c])
    const err=length(sub(out.ball.velocity,exact.velocity))
    row.n++
    row.maxSpin=Math.max(row.maxSpin,length(sub(out.ball.spin,exact.spin)))
    row.maxLoad=Math.max(row.maxLoad,m*length(out.changes[1].change))
    if(err>row.maxError) {row.maxError=err;row.worst={seed,speed,exact,out}}
    if(err>2e-6)row.fail++
  }
}
for(const [k,{worst,...row}] of Object.entries(kinds)) console.error(k,row,'worst seed',worst?.seed)
console.log(JSON.stringify({version,first,count,kinds},null,2))

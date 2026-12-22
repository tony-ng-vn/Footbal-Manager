import {direct,read,source,url,path,version,audit,ball,foot,scale,v,m,r,add,rng,unit,sub,length} from './lab.mjs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
const first=+process.argv[3],count=+process.argv[4]
assert(first>=9866000&&first+count<=9866400&&count<=100)
const p=url(path)
const variants={}
for(const factor of [1,3]) {
  const s=source.replace('192 * list.length',factor*192+' * list.length')
    .replace('let residual = 0','globalThis.counter(); let residual = 0')
    .replace('  solve()\n  // A loaded','  solve()\n  globalThis.divide()\n  // A loaded')
  const id=p+'?factor='+factor
  const hook=registerHooks({load(u,c,next){return u===id?{shortCircuit:true,source:s,format:'module-typescript'}:next(u,c)}})
  variants[factor]=(await import(id)).coupled
  hook.deregister()
}
let num,stage
globalThis.counter=()=>num[stage]++
globalThis.divide=()=>stage++
const families={}
function test(seed,family,b,cs,walls=[]) {
  const row=families[family]??={n:0,firstCap:0,secondCap:0,longCap:0,maxChange:0,maxErr:0,maxLongErr:0}
  const limit=192*(cs.length+walls.length)*(source.includes('walls.length ? 2 : 1')&&walls.length?2:1)
  num=[0,0];stage=0
  const a=variants[1](b,cs,walls)
  const short=num
  num=[0,0];stage=0
  const x=variants[3](b,cs,walls)
  row.n++
  if(short[0]===limit)row.firstCap++
  if(short[1]===limit)row.secondCap++
  if(num.some(n=>n===3*limit))row.longCap++
  const delta=Math.max(length(sub(a.ball.velocity,x.ball.velocity)),r*length(sub(a.ball.spin,x.ball.spin)),
    ...a.changes.map((c,i)=>length(sub(c.change,x.changes[i].change))))
  const errors=y=>Math.max(...Object.values(audit(b,cs,y,walls).errors))
  const error=errors(a),long=errors(x)
  if(delta>row.maxChange)row.worst={seed,short,extended:num,error,long}
  row.maxChange=Math.max(row.maxChange,delta)
  row.maxErr=Math.max(row.maxErr,error)
  row.maxLongErr=Math.max(row.maxLongErr,long)
}
const body=read('./stress.mjs').split('for(let seed=first;')[1].split('const summary=')[0]
assert(body.startsWith('seed<first+count;seed++)'))
// Reuse the exact same seeded inputs with the different observer above.
const take=new Function('first','count','test','rng','unit','add','v','ball','foot','scale','for(let seed=first;'+body)
take(first,count,test,rng,unit,add,v,ball,foot,scale)
console.log(JSON.stringify({version,first,count,families},null,2))
for(const [f,row] of Object.entries(families)) console.error(f,row.firstCap,row.secondCap,row.longCap,row.maxChange,row.maxErr,row.maxLongErr,JSON.stringify(row.worst))

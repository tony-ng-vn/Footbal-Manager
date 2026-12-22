import {pathToFileURL} from 'node:url'
const src = pathToFileURL(process.cwd()+'/research/phase1/runline/').href
const {opening} = await import(src+'opening.ts')
const {score,named,releases} = await import(src+'score.ts')
const {trace} = await import(src+'study.ts')
function difference(a,b,path) {
 if(Object.is(a,b))return
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return [path,a,b]
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])) {
   if(k==='option')continue
   const hit=difference(a[k],b[k],path+'.'+k)
   if(hit)return hit
 }
}
const seed=9886000,g=opening({seed,seconds:36})
for(const i of releases(g,32)){
 const e=g.events[i],who=named(g,e),tick=e.decisionTick
 if(!who)continue
 const x=score(g,i)
 const h=opening({seed,seconds:Math.ceil((e.time+4)*20)/20,split:{who,tick},rule:'both'})
 const y=score(h,i,who,x.u)
 const a=trace(g,x),b=trace(h,y)
 const change=difference(a,b,'')
 console.log(i,tick,who,y.changed,y.laterChanges,change)
 if(change&&!y.changed&&!y.laterChanges)break
}

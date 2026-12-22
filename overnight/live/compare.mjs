const use = name => import(process.cwd()+'/research/phase1/'+name+'.mjs')
const {frozen}=await use('duel/archive'),{scenario,capture}=await use('encounter/export'),{limbScreen}=await use('encounter/limbs')
const s=limbScreen()
for(const [file,name] of [['held-out','9868503-Right-active'],['residual-9868816','9868816-Right-active'],['clips','sleeve-Right-active']]){
const all=frozen(process.env.E,file+'.jsonl.gz')
const o=all[name]
if (!o) { console.log(Object.keys(all)); continue }
const n=JSON.parse(JSON.stringify(capture(name,scenario(...name.split('-'),s),s)))
console.log(name,Object.keys(o),Object.keys(n))
let count=0
function diff(o,n,p){
 if(o===n)return
 if(o && n && typeof o==='object' && typeof n==='object'){
 for (const k of new Set([...Object.keys(o),...Object.keys(n)]))diff(o[k],n[k],p+'.'+k)
 }else if(count++<8)console.log(p,JSON.stringify(o)?.slice(0,125),JSON.stringify(n)?.slice(0,125))
}
diff(o,n,'');console.log('total',count)
}

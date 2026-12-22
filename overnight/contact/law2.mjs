import {readFileSync,writeFileSync} from 'node:fs'
const src=readFileSync(process.env.O+'/trial1.mjs','utf8').split('const rows=records.map')[0]
export async function law(tangent,normal) {
  let code=src.replace('i<256','i<512').replace('speed:0)-vn','speed:0)-vn')
  if(tangent!=='full'){
    code=code.replace('const end=add',`
        const incoming=add(p.before,p.n,-dot(p.n,p.before))
        const available=len(incoming)/(p.inv+R**2/I)
        if('${tangent}'==='axis'){
          const axis=mul(incoming,-1/(len(incoming)||1))
          jt=mul(axis,Math.max(0,dot(jt,axis)))
        }
        const end=add`).replace('Math.min(1,p.mu*normal/(len(jt)||1))','Math.min(1,Math.min(available,p.mu*normal)/(len(jt)||1))')
  }
  if(normal!=='newton'){
    code=code.replace('function phase(speed)','function phase(speed,initial)').replace('const normal=Math.max(0,old+((p===shoe?speed:0)-vn)/p.inv)',`
        let req=p===shoe&&speed?initial:0
        const normal=Math.max(req,old-vn/p.inv)`)
    code=code.replace('phase(.65*closing)','phase(.65*closing,.65*compression.parts[0].normal)')
  }
  return import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {twoStages,records}').toString('base64'))
}
if(import.meta.main){
const table=[]
for(const grip of ['full','axis','bounded']) for(const rest of ['newton','poisson']){
 const mod=await law(grip,rest)
 for(const mu of [.55,.32,.68]){
 const rows=mod.records.map(r=>mod.twoStages(r,.45,mu)), count=p=>rows.filter(p).length
 const axes=rows.filter(x=>x.id[4]==='Left'&&['near',9867857].includes(x.id[2])).map(x=>({id:x.id.slice(2),drive:x.driven,free:x.free,work:x.work,motor:x.motor,comp:x.compression.parts[0].normal,rest:x.release.parts[0].normal}))
 const gain=count(x=>x.work>1e-8), inward=count(x=>x.driven<0)
 const tangent=count(x=>[x.compression,x.release].some(y=>y.parts.some(z=>z.tangent>1e-8)))
 const over=count(x=>x.compression.iterations>512||x.release.iterations>512)
 const restore=count(x=>x.release.parts[0].work-x.release.parts[0].tangent>-(.65**2)*(x.compression.parts[0].work-x.compression.parts[0].tangent)+1e-8)
 console.log(grip,rest,mu,'gain',gain,'closure',inward,'tangent',tangent,'over',over,'restore',restore,'open',axes.map(x=>x.drive.toFixed(4)).join(' '))
 table.push({grip,rest,mu,axes,gain,inward,tangent,over,restore})
 }}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(table,null,2)+'\n',{flag:'wx'})
}

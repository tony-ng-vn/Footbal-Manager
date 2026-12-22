import { readFileSync,writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
// Compare compression + release vs one accumulated solve, separating impulse
// measurement. Every variant sees exactly the same recorded positions.
const src=readFileSync(join(process.env.O,'trial1.mjs'),'utf8').split('const rows=records.map')[0]
const variants={
  staged:src,
  total:src.replace('phase(.65*closing)','phase(1.65*closing)').replace('const release=','const release=').replace('const compression=phase(0), release=', 'const compression=phase(0); b=v(c.incident.velocity);w=v(c.incident.spin);f=u; const release=').replace('phase(1.65*closing)','phase(.65*closing)'),
  incident:src.replace('const s=slip(p),','const s=slip(p),').replace('add(s,p.n,-vn)','add(p.before,p.n,-dot(p.n,p.before))').replace('let jt=add(add(p.j,p.n,-old)','let jt=add(zero'),
  normalReturn:src.replace('const compression=phase(0), release=', 'const compression=phase(0); shoe.mu=floor.mu=0;const release='),
  midpoint:src.replace('let jt=add','const mid=add(s,p.before);let jt=add').replace('add(s,p.n,-vn)','add(mid,p.n,-dot(p.n,mid))'),
}
const runs=[]
for(const [variant,code] of Object.entries(variants)){
  const lib=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {twoStages,records}').toString('base64'))
  for(const [mu,grip] of [[.45,.55],[.45,.32],[.45,.68],[.45,0],[0,.55],[0,0],[.225,.275]]){
    const r=lib.records.map(row=>lib.twoStages(row,mu,grip))
    const n=p=>r.filter(p).length
    const fails=n(x=>x.driven<0), excess=n(x=>x.work>1e-8), over=n(x=>x.compression.iterations>256||x.release.iterations>256)
    const kept=r.filter(x=>x.id[4]==='Left'&&['near',9867857].includes(x.id[2])).map(x=>({id:x.id.slice(2),drive:x.driven,work:x.work,motor:x.motor}))
    runs.push({variant,mu,grip,fails,excess,over,kept})
    if(variant==='staged'||grip===.55&&mu===.45)console.log(variant,mu,grip,'inward',fails,'energy',excess,'limit',over,'driven',kept.map(x=>+x.drive.toFixed(4)))
  }
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(runs,null,2)+'\n',{flag:'wx'})

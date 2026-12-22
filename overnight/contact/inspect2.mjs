import fs from 'node:fs'
const src=fs.readFileSync(process.env.O+'/variants.mjs','utf8').split('const runs=[]')[0]
const {variants}=await import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {variants}').toString('base64'))
for(const v of ['incident','normalReturn','total','staged']){
 const lib=await import('data:text/javascript;base64,'+Buffer.from(variants[v]+'\nexport {twoStages,records}').toString('base64'))
 const results=lib.records.map(r=>lib.twoStages(r))
 for(const x of results) if (x.id[4]==='Left'&&['near',9867857,9867400,9867543].includes(x.id[2])&&x.n[2]<-.1)
 console.log(v,...x.id.slice(2),[x.work,x.motor,x.driven,x.b[0],x.b[2],x.compression.parts[0].normal,x.release.parts[0].normal,x.compression.parts[1].normal,x.release.parts[1].normal,...['compression','release'].flatMap(p=>x[p].parts.map(y=>y.tangent))].map(x=>x.toFixed(3)).join(' '))
}

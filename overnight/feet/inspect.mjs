import { pathToFileURL } from 'node:url'
const {movement,reference}=await import(new URL('research/phase1/feet/feet.mjs',pathToFileURL(process.cwd()+'/')))
for(const mode of process.argv.slice(2)){
 const frames=movement(reference,mode)
 let no=0,gap=0,flight=0
 console.log('k,age,phase,root,leftAnchor,rightAnchor,toeForward,toeHeight,toeVx,rightClearance,release')
 for(const [k,f] of frames.entries()) {
   const [l,r]=f.boots
   const last=frames[k-1]?.boots[1].toe
   const v=last?(r.toe.x-last.x)*120:0
   const awake=l.plant||r.plant
   if (!awake) { flight++; no++; gap=Math.max(gap,no) } else no=0
   if(k%4===0||k>152&&k<164) console.log([k,(k-24)/120,f.phase,f.x,l.plant?.x,r.plant?.x,r.toe.x-f.x,r.toe.z,v,r.clearance,r.release?.t].map(x=>x===undefined?'-':Math.round(x*1000)/1000).join('\t'))
 }
 console.log(mode,'longest without anchor',gap,'total',flight)
}

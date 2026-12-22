import { pathToFileURL } from 'node:url'
const { movement, reference } = await import(new URL('research/phase1/feet/feet.mjs',pathToFileURL(process.cwd()+'/')))
const d = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
for(const mode of process.argv.slice(2)) for(const launch of [3,4,5]){
 const fs=movement({...reference,launch},mode)
 let lastV, maxA = -Infinity, minA=Infinity, atMax,atMin, minHeelToe=Infinity,maxHeelToe=0, minBootGap=Infinity, maxVert=0, maxAHeight=0, lowHeight=1000
 for(const [k,f] of fs.entries()){
  const [l,r]=f.boots
  const length=d(r.heel,r.toe)
  minHeelToe=Math.min(minHeelToe,length)
  maxHeelToe=Math.max(maxHeelToe,length)
  for (const x of ['toe','heel']) for (const y of ['toe','heel']) minBootGap=Math.min(minBootGap,d(l[x],r[y])-.11)
  lowHeight=Math.min(lowHeight,r.clearance)
  if(k===0)continue
  const prev=fs[k-1].boots[1]
  const vx=(r.toe.x-prev.toe.x)*120, vz=(r.toe.z-prev.toe.z)*120
  if(k>1){
   const ax=(vx-lastV.vx)*120
   if(ax>maxA){maxA=ax;atMax=k}
   if(ax<minA){minA=ax;atMin=k}
   maxVert=Math.max(maxVert,Math.abs(vz))
   maxAHeight=Math.max(maxAHeight,Math.abs(vz-lastV.vz)*120)
  }
  lastV={vx,vz}
 }
 console.log(mode,launch,'max Acc',maxA,atMax,(atMax-launch*6)/120,'brake',minA,atMin,(atMin-launch*6)/120,'heel toe minmax', minHeelToe,maxHeelToe,'minBootGap',minBootGap,'minClearance',lowHeight,'max vz/dzdt',maxVert,maxAHeight)
}

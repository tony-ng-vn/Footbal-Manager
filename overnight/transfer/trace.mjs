import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
const root=pathToFileURL(process.cwd()+'/'+process.env.L+'/')
const {unpack}=await import(new URL('receipt.mjs',root))
const {witness}=await import(new URL('witness.mjs',root))
const t=unpack(readFileSync(process.env.O+'/receipt-2201.json.gz'))
const {report,csv}=witness(t)
console.log('opening',report.opening.entry,report.opening.marker.gap,report.opening.error)
for (const r of report.impacts.slice(4)) {
 console.log(r.time,r.player,'defender',r.defender.root.id,r.defender.distance,'marker gap',r.markers[0].gap,'closing',r.markers[0].towardBall)
 console.log('local world ball / proxy / marker',r.localBall,r.proxy.local,r.markers[0].local)
 console.log('velocity / yaw / turn / gaze / phase',r.localSpeed,r.root.facing,r.gaitStart.turnRate,r.gazeFromBody,r.gaitStart.phase)
 console.log('plant',r.proxy.plantAtStart,r.gaitStart.boots.map(b=>!!b.plant),r.gaitEnd.boots.map(b=>!!b.plant),'speed',r.proxy.responseVelocity)
}
for (const c of report.cuts) console.log('route',c.measured.stock,c.route.filter((r,i)=>!i||c.route[i-1][1]!==r[1]||c.route[i-1][8]!==r[8]).map(r=>[r[0],r[1],r[8]]))
writeFileSync(process.env.O+'/witness.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
writeFileSync(process.env.O+'/inspection.csv',csv,{flag:'wx'})

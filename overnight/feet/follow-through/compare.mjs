import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const {pairs} = await import(new URL('research/phase1/feet/run.mjs',pathToFileURL(process.cwd()+'/')))
for (const group of ['dev','challenge']) {
 const table=[]
 const full = {}
 for (const mode of ['quintic','longer','landing','cadence']) {
  const result = pairs(group,mode)
  full[mode]=result
  if (mode==='quintic') table.push({mode:'plant',...result.plant})
  table.push({mode,...result.candidate,...result.vsPlant})
 }
 writeFileSync(new URL('./'+group+'-comparison.json',import.meta.url),JSON.stringify(full)+'\n')
 console.log(group)
 for (const arm of table) {
  const { mode, ok, driven, gains,losses, misses, wrongSide, heel,unsupported,repeated, through,sustainedSuccesses, shiftedPlants, plantShiftMm, maxSpeed, maxDv, exitBrake,exitDv,rejoinDv } = arm
  console.log(mode, { ok, driven, gains,losses,misses,wrongSide,heel,unsupported,repeated,through,sustainedSuccesses,shiftedPlants,plantShiftMm,maxSpeed,maxDv,exitBrake,exitDv,rejoinDv })
 }
}

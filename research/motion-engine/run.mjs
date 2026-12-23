import { readFileSync,writeFileSync } from 'node:fs'
import { modes, simulate } from './live.ts'
const dir = 'artifacts/motion-engine/'
const poses = JSON.parse(readFileSync(dir+'poses.json'))
const runs = modes.map(mode => {
  const run = simulate(poses,mode)
  const min = k => Math.min(...run.frames.map(f=>f[k]??Infinity))
  console.log(mode,run.events,min('leftGap'),min('rightGap'))
  return run
})
writeFileSync(dir+'live.json',JSON.stringify(runs,null,2))

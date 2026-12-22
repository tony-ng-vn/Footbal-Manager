import {readFileSync} from 'node:fs'
for(const r of JSON.parse(readFileSync(process.argv[2]))) {
 const v=r.effect
 console.log(JSON.stringify([r.arm,r.computed.action,r.sent.action,r.cue,r.ageAtCue,r.entry.entered,r.legacyPass,r.matched,
  r.retained,v?.start,v?.status,v?.issued,v?.closing,v?.cueClosing,v?.affiliation?.distanceGain,v?.affected,v?.laterInteractions]))
}

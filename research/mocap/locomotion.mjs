// Same CMU conversion, cache checks and marker format as the four pilot clips.
import { inspect } from './inspect.mjs'

const clips = [
  ['16.run,jump,walk/16_47.walk.bvh', '8bb3d814b46ee444f47d97ea25d0b26b481b88ef42141a6efe325b767f86656b'],
  ['16.run,jump,walk/16_36.run-jog.bvh', '33cfaa51e5c461ebdba33ed57c80e5384c668b17efd455374c77579ab9ddc101'],
  ['143.General-Subject-Capture/143_01.Run.bvh', '231b99092e6bfcc60112dea79ead17f491d7b44b7443b8d8568928b965bf8ca7'],
]

const results = clips.map(clip => inspect(clip, 'artifacts/locomotion', true))
console.log(JSON.stringify(results, null, 2))

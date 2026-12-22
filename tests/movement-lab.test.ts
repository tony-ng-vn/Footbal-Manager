import assert from 'node:assert/strict'
import test from 'node:test'
import { parseMotion, frameAt } from '../src/body/comparison.ts'

const first = { time: 4, joints: { Hips: [0, 1, 0], LeftFoot: null }, contacts: { left: false } }
const last = { time: 4.2, joints: { left_ankle: [0, 0, 0] } }

test('movement lab keeps absolute time, unknown joints and the same pose after seeking', () => {
  const frames = parseMotion({frames:[first,last]})
  assert.equal(frames[0].contacts.left, false)
  assert.equal(frames[0].contacts.right, undefined)
  assert.equal(frames[0].joints.LeftFoot, undefined)
  assert.deepEqual(frames[1].joints.LeftFoot,[0,0,0])
  const times = frames.map(f => f.time)
  assert.deepEqual([3,4,4.1,4.2,5,4.1].map(t => frameAt(times,t)),[-1,0,0,1,-1,0])
})

test('reject ambiguous or unusable motion instead of displaying invented poses', () => {
  for (const frames of [[],[last,first],[first,first],[{time:0,joints:{Hips:[1,2]}}],
    [{time:0,joints:{unknown:[1,2,3]}}]]) {
    assert.throws(() => parseMotion({frames}))
  }
})

test('fit joins simulated positions by timestamp and keeps plant labels separate', () => {
  const frames = parseMotion({
    inferred:{confidence:'low depth',frames:[{...first,contacts:undefined,plants:['Left']},last]},
    simulated:{ballCentre:[{time:4.2,position:[1,2,3]}]}
  })
  assert.equal(frames[0].ball,undefined)
  assert.deepEqual(frames[1].ball,[1,2,3])
  assert.deepEqual(frames[0].plants,['Left'])
  assert.equal(frames[0].contacts.left,undefined)
  assert.equal(frames[0].confidence,'low depth')
})

test('capture retains local coordinates and visibility without inferring world support', () => {
  const pose = {t:7,joints:[[0,-.8,0],null],visibility:[.2,.9],contact:[true,false],ballUVR:[1,2,3]}
  const input = {space:'inferred hip-relative metres, camera right/up/toward viewer',
    names:['LeftFoot','RightFoot'], frames:[pose,{t:7.1,joints:null,visibility:null}]}
  const [sample,gap] = parseMotion(input)
  assert.deepEqual(sample.joints.LeftFoot,[0,-.8,0])
  assert.equal(sample.joints.RightFoot,undefined)
  assert.equal(sample.visibility?.LeftFoot,.2)
  assert.equal(sample.ball,undefined)
  assert.deepEqual(sample.contacts,{})
  assert.equal(gap.time,7.1)
  assert.deepEqual(gap.joints,{})
  assert.throws(()=>parseMotion({...input,frames:[{...pose,visibility:[.2]}]}))
})

test('reject legacy strikes without support or velocity', () => {
  assert.throws(()=>parseMotion({inferred:{frames:[first,last]},
    simulated:{hits:[{elapsed:.1,side:'Right',speed:3}]}}),/support and velocity/)
})

if (process.env.MOVEMENT_CLOUD) test('corrected A preserves the anatomical cut and simulated trajectory', async () => {
  const {readFileSync} = await import('node:fs')
  const {execFileSync} = await import('node:child_process')
  function pinned(file:string) {
    const bytes = readFileSync('artifacts/movement/cloud/a-'+file+'.json')
    const source = 'a5648f0c35dce769e454f4cce20602e9c0194dc7:research/human-motion/experiment-a/'
    assert(bytes.equals(execFileSync('git',['show',source+file+'.json'])),file+' differs from corrected A')
    return JSON.parse(bytes.toString())
  }
  const frames = parseMotion(pinned('motion'))
  const check = pinned('metrics').checks.reconstruction
  assert.equal(frames.length,52)
  assert.deepEqual(frames.flatMap(f=>f.hits??[]),check.hits)
  assert.equal(frames[13].hits?.length??0,0)
  const hit = frames[14].hits![0]
  assert.equal(hit.side,'Left')
  assert.deepEqual(hit.support,['Right'])
  assert.deepEqual(frames[13].plants,['Right'])
  assert(frames[0].joints.LeftFoot[1]>frames[0].joints.RightFoot[1])
  assert.deepEqual(frames[14].joints.RightFoot,frames[13].joints.RightFoot)
  assert(hit.velocity[0]<0 && hit.velocity[2]>0)
  assert.deepEqual(frames.at(-1)!.ball,check.ballEnd)
  assert(check.ballEnd[0]<frames[13].ball![0] && check.ballEnd[2]>frames[13].ball![2])
  assert.deepEqual(frames[14].contacts,{})
})

// Same offline extraction as the review trial. Keep IK private to the game.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
export const dir = 'artifacts/motion-engine/'
mkdirSync(dir, { recursive: true })
const animation = readFileSync('src/body/animation.ts','utf8')
const solver = animation.match(/const a = new Vector3[\s\S]+?(?=\/\/ Signed angle)/)?.[0]
assert.ok(solver?.includes('function reach('))
writeFileSync(dir+'ik.ts', `import {Bone,Vector3,Quaternion} from 'three'
import {bend,type Side} from '../../src/body/rig.ts'
${solver}
export {reach}`)
export function checked(file, sha) {
  const bytes = readFileSync(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, file)
  return bytes
}

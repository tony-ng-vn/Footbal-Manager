// Run only in Node after the match. Use the game rig and actual motion
// bytes. Leave only the kit texture unpainted, as in check-rig.mjs.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { matchPlayers, skyAndRed } from '../../../src/body/match.ts'

export async function unpainted() {
  assert.equal(typeof document,'undefined')
  const fetch=globalThis.fetch
  try {
    globalThis.fetch=async path=>{
      assert.equal(path,'/motion/actions.bin')
      return new Response(readFileSync('public'+path))
    }
    globalThis.document={createElement(kind) {
      assert.equal(kind,'canvas')
      return {getContext:()=>({fillRect(){},fillText(){}})}
    }}
    const cast=await matchPlayers(skyAndRed)
    return {cast,restore(){
      globalThis.fetch=fetch
      delete globalThis.document
    }}
  } catch (error) {
    globalThis.fetch=fetch
    delete globalThis.document
    throw error
  }
}

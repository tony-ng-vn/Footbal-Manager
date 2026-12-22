// A final A/A check across the earlier and repaired capture. No loader hooks.
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const dir=fileURLToPath(new URL('.',import.meta.url))
const [root,harness='research/phase1/delivery']=process.argv.slice(2)
const {arms,basename,read,play,moduleAt,sha}=await import(pathToFileURL(resolve(harness,'tape.mjs')).href)
const {score}=await import(pathToFileURL(resolve(harness,'outcomes.mjs')).href)
for(const [seed,opponent,direction] of [[9865500,'equal',1],[9865503,'low',-1]]){
  for(const arm of arms){
    const spec={seed,opponent,direction,arm,seconds:60}
    const file=basename(spec)+'.json.gz'
    const engine=await import(moduleAt(root,arm,'eleven/match.ts'))
    const actor=await import(moduleAt(root,arm,'small-match/player.ts'))
    assert.equal(actor.setInspector,undefined)
    assert.equal(actor.chooseKick,undefined)
    const tape=read(join(dir,'final-0',file))
    const native=play(engine,spec)
    for(const key of Object.keys(native)) assert.equal(sha(native[key]??null),sha(tape[key]??null),key)
    assert.equal(sha(score(native)),sha(tape.rows))
    if(seed===9865503 && arm==='both'){
      const strikes=native.events.filter(e=>e.kind==='strike' && e.player==='home-2' && e.chosenAt===857)
      assert.deepEqual(strikes.map(e=>e.decisionTick),[858,869])
    }
    console.log(file, native.entire.eventHash,tape.rows.length,'passes')
  }
}

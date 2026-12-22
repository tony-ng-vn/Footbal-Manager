// Independent motor replay on the saved, sealed inputs. Never call canStart.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
const {steps}=await import(pathToFileURL(resolve('research/phase1/feet/feet.mjs')))
const folder=new URL('./',import.meta.url)
const seal=JSON.parse(readFileSync(new URL('freeze.json',folder)))
const memo=new Map()
let asks=0, blocked=0, accepted=0, go=0, refused=0, windows=0
function attempt({pace,phase,side},tick) {
    const key=JSON.stringify([pace,phase,side,tick])
    if (memo.has(key)) return memo.get(key)
    const motor=steps({pace,phase,side},'quintic')
    let f=motor.next().value
    for (let k=0;k<tick*6;k++) f=motor.next(false).value
    assert.equal(f.swing,false)
    motor.next(true)
    memo.set(key,f.swing)
    return f.swing
}
for (const [name,group] of Object.entries(seal.schedule)) for (let i=0;i<group.batches;i++) {
    const file=new URL('fresh/'+name+'-'+i+'.jsonl.gz',folder)
    for (const line of gunzipSync(readFileSync(file)).toString().trim().split('\n')) {
        const row=JSON.parse(line)
        for (const [condition,c] of Object.entries(row.cases)) {
            const a={...row.spec.a}
            if (condition==='shiftedA') a.phase=(a.phase+.5)%1
            for (const {pair,arm} of Object.values(c.arms)) {
                const r=pair.A
                const hold=arm==='retry'||arm==='retry5'
                if (hold) {
                    const from=arm==='retry'?4:5
                    for (const [tick,choice,reason] of r.log) {
                        if (tick<from) {assert.equal(choice,'wait');continue}
                        asks++
                        const can=attempt(a,tick)
                        if (can) accepted++
                        else blocked++
                        assert.equal(choice,can?'go':'wait')
                        assert.equal(reason,can?'gate open':'gate shut')
                    }
                    if (r.status==='decline') {
                        assert.equal(r.tick,13)
                        assert.equal(r.closed,14-from)
                        windows++
                    }
                }
                if (r.status==='launch'||r.status==='refused') {
                    go++
                    const open=attempt(a,r.tick)
                    assert.equal(open,r.status==='launch')
                    if (!open) refused++
                    if (arm==='fixed') assert.equal(r.tick,4)
                    if (arm==='once5') assert.equal(r.tick,5)
                    if (arm==='once3') assert.equal(r.tick,3)
                }
            }
        }
    }
}
console.log(JSON.stringify({asks,blocked,accepted,windows,go,refused,distinctIsolatedMotorCopies:memo.size}))

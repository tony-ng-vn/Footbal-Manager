// Pinned offline reader. No archive file is applied to the game.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const file = name => resolve(process.env.S, 'inputs', name)
function verified(name, digest) {
  const data = readFileSync(file(name))
  assert.equal(sha(data), digest, 'Damaged archived input ' + name)
  return data
}
const freeze = JSON.parse(verified('later/freeze.json',
  'f6ba1772700bb20c84dafc2d0448366b82611238a5ff996df83b51ae20fa45da'))
assert.equal(freeze.base, 'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(sha(readFileSync('public/motion/actions.bin')), freeze.fixedInputs.motion)

function readSources() {
  const patch = verified('later/later-full.patch',
    '7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43')
  const sources = new Map()
  for (const part of patch.toString().split(/^diff --git /m).slice(1)) {
    const rows = part.split('\n')
    const name = rows[0].match(/^a\/research\/phase1\/((?:transfer|later)\/[\w.-]+) /)[1]
    const i = rows.findIndex(line=>line.startsWith('@@ '))
    const count = Number(rows[i].match(/^@@ -0,0 \+1,(\d+) @@/)[1])
    const body = rows.slice(i+1,i+1+count)
    assert.equal(body.length,count)
    assert(body.every(line=>line.startsWith('+')))
    const text = body.map(line=>line.slice(1)).join('\n')+'\n'
    assert.equal(sha(text), freeze.files['research/phase1/'+name], name)
    sources.set(name,text)
  }
  assert.equal(sources.size,41)
  assert.equal(sources.size,Object.keys(freeze.files).length)
  return sources
}
function replace(text, anchor, change) {
  assert.equal(text.split(anchor).length,2,anchor)
  return text.replace(anchor,()=>change)
}

// Restore the mirror clip from Encounter's actor and advance the clip's own
// clock across a chord. Transfer/later's unassisted actor had no kick clock.
// No event or ball argument is supplied to the animator.
function activeActor(source) {
  let s = replace(source,'let shape, clips', [
    "import { leftFooted } from '../../../src/body/contacts.ts'",
    'let shape, clips, left',
  ].join('\n'))
  s = replace(s,'clips ??= makeClips(motion)',
    "clips ??= makeClips(motion)\n  left ??= makeClips(leftFooted(motion),['Kick'])[0]")
  s = replace(s,'new Animator({ mesh,joints },clips)','new Animator({ mesh,joints },clips,left)')
  s = replace(s,'pose:p=>model.pose(p)', 'pose:p=>model.pose(p,undefined,p.activeLeg===0)')
  return replace(s,'  return p\n}', [
    '  if (a.weights.Kick || b.weights.Kick) {',
    '    p.activeLeg=a.activeLeg??b.activeLeg',
    '    p.kick=a.kick>=0?a.kick+f/120:b.kick-(1-f)/120',
    '  }',
    '  return p',
    '}',
  ].join('\n'))
}
async function load() {
  const src = readSources()
  const url = name => pathToFileURL(resolve('research/phase1',name)).href
  src.set('transfer/observe.mjs',replace(src.get('transfer/observe.mjs'),
    "readFileSync(new URL('references.json',import.meta.url))",JSON.stringify(src.get('transfer/references.json'))))
  src.set('later/actor.mjs',activeActor(src.get('later/actor.mjs')))
  // For a separately labelled envelope only, consider every qualifying
  // private sample even before ETA crosses the launch threshold. The same
  // fitted action, measured speed, check times and support gate still apply.
  let response = src.get('transfer/response.mjs')
  response = replace(response,'function response() {','function response(envelope=false) {')
  response = replace(response,'if (eta<=peak*DT) {','if (envelope?speed>1.5:eta<=peak*DT) {')
  src.set('transfer/response.mjs',response+'\nexport { response, available, clips, peak }\n')
  const virtual = new Map([...src].map(([name,text])=>[url(name),text]))
  const hook = registerHooks({
    resolve(name,ctx,next) {
      if (name.startsWith('.') || name.startsWith('file:')) {
        const path = new URL(name,ctx.parentURL).href
        if (virtual.has(path)) return {url:path,format:'module',shortCircuit:true}
      }
      if (process.env.TRANSFER_PACKAGE && (name==='three'||name.startsWith('three/')))
        return next(name,{...ctx,parentURL:pathToFileURL(process.env.TRANSFER_PACKAGE).href})
      return next(name,ctx)
    },
    load(path,ctx,next) {
      if (virtual.has(path)) return {format:'module',source:virtual.get(path),shortCircuit:true}
      return next(path,ctx)
    },
  })
  try {
    const lab = {}
    for (const name of ['transfer/observe','transfer/receipt','transfer/probe','transfer/gait',
      'transfer/sweep','transfer/response','later/window','later/cuts','later/markers',
      'later/actor','later/material','later/bodies','later/links']) {
      lab[name.split('/')[1]] = await import(url(name+'.mjs'))
    }
    lab.controller = await import(url('../../src/body/controller.ts'))
    lab.reach = await import(url('../contact/reach.mjs'))
    lab.three = await import('three')
    lab.slots = (await import(url('../../src/body/surface.ts'))).slots
    return lab
  } finally { hook.deregister() }
}
export const lab = await load()
export const {hash} = lab.observe

// These are selectors outside the controller. No evaluation clock, actor
// name, target, true ball or event is passed to the action module.
const incidents = {
  focal: [2201,4.715341770497051,6.050787320338174],
  short: [2201,8.059231582295967,8.520131916088214],
  approach: [2203,4.7036082013081915,6.101887347761442],
  home: [2204,1.3900631768220104,3.1851842864409234],
  away: [2205,1.3896887600028995,3.133268940821508],
}
export const cases = Object.keys(incidents)
export async function incident(key) {
  assert(Object.hasOwn(incidents,key),'Unregistered incident')
  const [seed,start,old] = incidents[key]
  const csv = verified('later/data/original.csv',freeze.fixedInputs['data/original.csv'])
  const ref = csv.toString().split('\n').map(row=>row.split(','))
    .find(row=>Number(row[0])===seed && row[1]==='base' && Number(row[2])===start)
  assert.equal(Number(ref[9]),old)
  let tape
  if (seed===2201) {
    const bytes = verified('receipt-2201.json.gz',freeze.fixedInputs['../receipt-2201.json.gz'])
    tape = lab.receipt.unpack(bytes)
  } else {
    // Existing summary files omit the substeps. Only regenerate this prefix.
    const archive = JSON.parse(gunzipSync(verified('original.json.gz',freeze.fixedInputs['../original.json.gz'])))
    const seconds = Math.ceil(old)
    tape = await lab.observe.record(seed,'base',seconds)
    const ref = archive.refs.find(r=>r.seed===seed)
    assert.equal(hash(tape.events), hash(ref.events.filter(e=>e.time<=seconds+1e-9)))
  }
  const n = tape.hits.findIndex(h=>h.event.time===start)
  assert(n>=0)
  const [a,b] = tape.hits.slice(n,n+2)
  assert.deepEqual([a.event.player,a.event.kind,a.event.action,b.event.player,b.event.time],
    [ref[3],'strike','pass',ref[5],old])
  const query = lab.probe.query(tape,a,b)
  assert.equal(query.error,0)
  const x = lab.cuts.redact(tape,query)
  assert(!x.reason)
  assert.equal(x.decisions.length,x.tick+1)
  assert.equal(x.roots.length,x.k+1)
  assert.deepEqual(x.pre.at(-1).end,x.incident)
  // Throw away the release request, the planned target and all descriptive
  // metadata in every intent. The motor still needs its steering destination.
  delete x.named
  delete x.cmd
  for (const d of x.decisions) d.intents = d.intents.map(({target,facing,swing,action,...rest})=>{
    const cmd = {target,facing,swing,action}
    for (const k of ['speed','pace','runFacing','strafe']) if (k in rest) cmd[k]=rest[k]
    return cmd
  })
  return {key,x,error:query.error,source:tape.audit?.samplesHash??freeze.fixedInputs['../receipt-2201.json.gz'],
    refMarkerMm:Number(ref[11])*1000}
}

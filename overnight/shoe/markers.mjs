// Reconcile every first marker entry available from the other study by
// its exact motion arm. Do not import its solver or subsequent trajectory.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const load=p=>import(pathToFileURL(resolve('research/phase1',p)))
const {starts}=await load('timing/starts.mjs')
const {run}=await load('timing/trial.mjs')
const {input,single}=await load('shoe/inputs.mjs')
const {evaluate}=await load('shoe/run.mjs')
const {build}=await load('shoe/bake.mjs')
const {selected}=await load('shoe/choice.mjs')
const shoes=build(selected)
const folder=process.env.S
const file=readFileSync(folder+'/../contact/results/shoe.csv')
const sha=createHash('sha256').update(file).digest('hex')
assert.equal(sha,JSON.parse(readFileSync(folder+'/freeze.json')).evidence['../contact/results/shoe.csv'])
const [header,...data]=file.toString().trim().split(/\r?\n/).map(s=>s.split(','))
const names=new Map()
for(const group of ['controls','validation','final','broad']) for(const v of starts(group))
  names.set(String(v.key),v.start)
const historical=JSON.parse(gunzipSync(readFileSync(folder+'/final/material.json.gz')))
const records=[]
for(const fields of data) {
  const row=Object.fromEntries(header.map((n,i)=>[n,fields[i]]))
  if(row.number!=='1')continue
  const name=row.case
  let regular
  if(name.includes('/')) {
    const [key,arm,side]=name.split('/')
    const start=names.get(key)
    assert.ok(start && !start.changeAt)
    const {trial,exit}=run({...start,side},arm)
    const person={...single(trial.frames,side,arm),exit}
    const saved={hits:trial.hits,balls:trial.frames.map(f=>f.ball)}
    const r=input(name,[person],saved.balls[0],{saved,start:trial.input})
    regular=evaluate(r,shoes,selected,{audit:true,verify:true,inspectMiss:true},records.length)
  } else regular=historical.find(v=>v.name===name)
  assert.equal(regular.old.name+'/'+regular.old.part,row.marker,name)
  const deltaUs=(regular.old.time-Number(row.time_s))*1e6
  const skinDeltaMm=regular.measured.gapMm-Number(row.skin_gap_mm)
  const summary={name,marker:row.marker,command:regular.players[0].command,launch:regular.players[0].launch,
    deltaUs,skinDeltaMm,prior:Number(row.skin_gap_mm),restored:regular.measured.gapMm,
    oldS:regular.old.time,firstS:regular.first.time,firstName:regular.first.name,
    closing:regular.first.closing,exitZ:regular.first.exit?.[2],status:regular.result.code}
  records.push({summary,regular})
}
console.log('First entries',records.length,'max delta us',Math.max(...records.map(v=>Math.abs(v.summary.deltaUs))),
  'max surface difference mm',Math.max(...records.map(v=>Math.abs(v.summary.skinDeltaMm))))
for(const {summary:m} of records) if(m.name.match(/^otherLane|^9867859|^9868816-Right-active|^near/)||
  Math.abs(m.skinDeltaMm)>.1) console.log(JSON.stringify(m))
writeFileSync(process.argv[2],JSON.stringify({sha,records})+'\n',{flag:'wx'})

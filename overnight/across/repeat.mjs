// A single fresh path for a given policy and draw suffices across nested comparisons.
import {source,dir} from './record.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {panel}=await source('starts')
const {variants}=await source('policy')
const {evaluate,save,summarize}=await source('study')
const {controls}=await source('trial')
const draws=JSON.parse(readFileSync(dir+'/draws.json'))
for(const name of ['axes','development','parallel','slant','match']){
 const inputs=panel(name,name==='match'?JSON.parse(readFileSync(dir+'/match.json')):null)
 assert.deepEqual(inputs,draws[name])
 const axis=name==='axes',tag=axis?'axis':name
 const all=name==='match'?variants('selected'):{...variants('centred'),...variants('selected')}
 const trial=evaluate(inputs,all)
 const versions=name==='match'?[['match-trial','selected']]:[
  ...(axis?[['round1',null]]:[]),['round3-'+tag,'meet'],
  ...(axis?[]:[['round4-'+tag,'reserve']]),['round5-'+tag,'centred'],['round10-'+tag,'selected']]
 for(const [file,which] of versions) {
  const arms=[...controls,...(which?Object.keys(variants(which)):[])]
  const rows=trial.rows.map(r=>({...r,results:Object.fromEntries(arms.map(a=>[a,r.results[a]]))}))
  save(dir+'/'+file,{rows,summary:summarize(rows)},true)
 }
}
console.log('Matched every nested development result and both files for each panel.')

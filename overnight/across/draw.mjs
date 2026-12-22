import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {panel}=await import(pathToFileURL(process.cwd()+'/research/phase1/across/starts.mjs'))
const a=process.env.A
const match=JSON.parse(readFileSync(a+'/match.json'))
const rows=Object.fromEntries(['axes','development','parallel','slant','match'].map(g=>[g,panel(g,match)]))
const all=Object.values(rows).flatMap(g=>Object.values(g))
assert.ok(all.every(x=>Math.abs(60-x.direction)>.001))
const bytes=JSON.stringify(rows,null,2)+'\n'
if(process.argv.includes('--check'))assert.equal(readFileSync(a+'/draws.json','utf8'),bytes)
else writeFileSync(a+'/draws.json',bytes,{flag:'wx'})
console.log(all.length,'draws, no 60 degree route.',createHash('sha256').update(bytes).digest('hex'))

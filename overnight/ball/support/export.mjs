import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sources,ankles,digest} from './probe.mjs'
for(const name of process.argv.slice(2)){
  const dir=new URL('versions/'+name+'/',import.meta.url)
  mkdirSync(dir,{recursive:true})
  for(const [file,text] of [['contact.ts',sources[name]],['ankle.ts',ankles[name]]]){
    const path=new URL(file,dir)
    if(existsSync(path))assert.equal(readFileSync(path,'utf8'),text)
    else writeFileSync(path,text)
  }
  console.log(name,digest(sources[name]),digest(ankles[name]))
}

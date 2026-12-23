import { build } from 'vite'
import { readFileSync,writeFileSync } from 'node:fs'
const src = 'research/motion-engine/', out = 'artifacts/motion-engine/'
const json = name => JSON.parse(readFileSync(out+name+'.json'))
const data = { model:readFileSync('public/models/footballer.glb').toString('base64'),
  keys:json('take').keys, poses:json('poses'), examples:json('examples') }
const result = await build({ configFile:false,build:{ write:false,target:'esnext',
  lib:{entry:src+'viewer.js',formats:['es']}, minify:true } })
const [chunk] = result[0].output
const script = '<script type="module">window.lab='+JSON.stringify(data)+';\n'+chunk.code+'\n</script>'
writeFileSync(out+'review.html',readFileSync(src+'review.html','utf8').replace('<!-- bundle -->',()=>script))

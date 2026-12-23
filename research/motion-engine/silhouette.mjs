// Compare the port against the surviving original RGBA renders in their
// original camera before changing the rig, projection or floor.
import { chromium } from 'playwright-core'
import { build } from 'vite'
import sharp from 'sharp'
import { readFileSync,writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const dir='artifacts/motion-engine/'
const result = await build({configFile:false,build:{write:false,target:'esnext',
  lib:{entry:'research/motion-engine/mask.js',formats:['es']}}})
const html=dir+'mask.html'
writeFileSync(html,'<script type="module">window.model="'+readFileSync('public/models/footballer.glb').toString('base64')+'";'+result[0].output[0].code+'</script>')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage()
  page.on('pageerror',console.error)
  await page.goto(pathToFileURL(resolve(html)).href)
  await page.waitForFunction(()=>!!window.mask)
  const {keys}=JSON.parse(readFileSync(dir+'take.json'))
  const alpha=file=>sharp(file).extractChannel('alpha').raw().toBuffer()
  const scores=[]
  for(const [i,key] of keys.entries()) {
    const a=await alpha(dir+'source/f'+i+'.png')
    const b=await alpha(Buffer.from(await page.evaluate(p=>window.mask(p),key.reference),'base64'))
    assert.equal(a.length,b.length)
    let match=0, union=0
    for(let j=0;j<a.length;j++) {
      if(a[j]>=128 || b[j]>=128) union++
      if(a[j]>=128 && b[j]>=128) match++
    }
    scores.push(match/union)
  }
  writeFileSync(dir+'silhouette.json',JSON.stringify(scores))
  console.log('Minimum silhouette IoU',Math.min(...scores),'over',scores.length,'frames')
  assert.ok(Math.min(...scores)>.99)
} finally {await browser.close()}

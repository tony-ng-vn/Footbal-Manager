import { mkdir, writeFile } from 'node:fs/promises'
import { withBrowser } from './body-browser.mjs'

await mkdir('public/models',{recursive:true})
await withBrowser(async page=>{
  await page.route('**/export.html',route=>route.fulfill({
    contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">',
  }))
  await page.goto('/export.html')
  for (const detail of ['close','tactical']) {
    const {data,error,triangles} = await page.evaluate(async level=>{
      const {exportPlayer} = await import('/assets/footballer/export.ts')
      return exportPlayer(level)
    },detail)
    const path = 'public/models/footballer'+(detail==='close'?'':'-tactical')+'.glb'
    const bytes = Buffer.from(data,'base64')
    await writeFile(path,bytes)
    console.log(path,bytes.length,'bytes,',triangles,'triangles,',error,'m round-trip error')
  }
})

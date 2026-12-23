import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const dir = 'artifacts/motion-engine/'
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:1200,height:936}})
  await page.goto(pathToFileURL(resolve(dir+'review.html')).href)
  await page.waitForFunction(()=>!!window.frame)
  const ff = spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-r','60','-i','-',
    '-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',dir+'comparison.mp4'],
    {stdio:['pipe','ignore','inherit']})
  const done = once(ff,'exit')
  try {
    // Full take, then two complete repetitions per live condition at 1x.
    for (const [tab,choice,count] of [[1,0,300],...[0,1,2,3,4,5,6].map(i=>[0,i,39])]) {
      const frames = []
      for(let i=0;i<count;i++) {
        const data = await page.evaluate(([n,k,t])=>{
          window.frame(n,k,t)
          const src=document.querySelector('canvas')
          const out=document.createElement('canvas')
          out.width=src.width
          out.height=src.height+56
          const ctx=out.getContext('2d')
          ctx.fillStyle='#18292e'
          ctx.fillRect(0,0,out.width,56)
          ctx.fillStyle='white'
          ctx.font='bold 20px sans-serif'
          ctx.fillText(document.querySelector('#first').textContent,24,35)
          ctx.fillText(document.querySelector('#second').textContent,out.width/2+24,35)
          ctx.drawImage(src,0,56)
          return out.toDataURL('image/jpeg',.95).split(',')[1]
        },[tab,choice,tab?i:i*2])
        frames.push(Buffer.from(data,'base64'))
      }
      for(const frame of tab?frames:[...frames,...frames]) {
        if (!ff.stdin.write(frame)) await once(ff.stdin,'drain')
      }
    }
  } finally { ff.stdin.end() }
  assert.equal((await done)[0],0)
} finally { await browser.close() }

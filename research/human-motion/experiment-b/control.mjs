// Offscreen paired test. Use the production inspector's fitted CMU motion as truth.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
const server = await createServer({ server: { host:'127.0.0.1', port:5194 } })
await server.listen()
const browser = await chromium.launch({executablePath:process.env.CHROME || '/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror',e=>errors.push(e))
  await page.goto(server.resolvedUrls.local[0]+'research/human-motion/experiment-b/?control')
  await page.waitForFunction(()=>window.renderControl)
  for (const angle of [0,65]) {
    const dir = 'artifacts/b/cmu'+angle
    mkdirSync(dir,{recursive:true})
    const truth = []
    for(let i=0;i<24;i++) {
      const t = 4+i/12
      const {image,...sample} = await page.evaluate(([t,a])=>window.renderControl(t,a),[t,angle])
      writeFileSync(dir+'/'+t+'.jpg',Buffer.from(image.split(',')[1],'base64'))
      truth.push(sample)
    }
    writeFileSync(dir+'/truth.json',JSON.stringify(truth))
  }
  await page.goto(server.resolvedUrls.local[0]+'research/human-motion/experiment-b/')
  await page.waitForSelector('output:not(:empty)')
  await page.screenshot({path:'artifacts/b/demo.png'})
  await page.click('#view')
  await page.selectOption('#take','drill')
  await page.click('#play')
  await page.waitForFunction(()=>document.querySelector('output').textContent.startsWith('7.'))
  if(errors.length) throw errors[0]
} finally {
  await browser.close()
  await server.close()
}

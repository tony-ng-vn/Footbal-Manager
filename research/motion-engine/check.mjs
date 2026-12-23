import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = 'artifacts/motion-engine/'
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:1120,height:800}})
  const errors = []
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.goto(pathToFileURL(resolve(dir+'review.html')).href)
  await page.waitForFunction(()=>!!window.frame,null,{timeout:8000})
  const runs=JSON.parse(readFileSync(dir+'live.json'))
  for (const tab of [0,1,2]) {
    for(let i=0;i<7;i++) {
      const image = await page.evaluate(([n,i])=>window.frame(n,i,[21,165,45][n]),[tab,i])
      assert.ok(image.length>10000)
      if (!tab) {
        const events = await page.evaluate(()=>window.events())
        assert.deepEqual(events.map(e=>[e.tick,e.side,e.kind]),runs[i].events.map(e=>[e.tick,e.side,e.kind]))
        for (const [j,event] of events.entries()) assert.ok(Math.abs(event.time-runs[i].events[j].time)<1e-8)
      }
    }
  }
  await page.getByRole('button',{name:'Live ball'}).click()
  await page.locator('#event').click()
  assert.equal(await page.locator('output').textContent(),'2.675 s')
  await page.screenshot({path:dir+'review.png'})
  for(const [n,i,t] of [[1,0,165],[2,0,45],[0,2,40]]) {
    const data = await page.evaluate(args=>window.frame(...args),[n,i,t])
    writeFileSync(dir+'panel'+n+'.jpg',Buffer.from(data,'base64'))
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}

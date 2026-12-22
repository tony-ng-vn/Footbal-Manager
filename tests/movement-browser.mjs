import assert from 'node:assert/strict'
import { withBrowser } from '../tools/body-browser.mjs'

await withBrowser(async page => {
  page.on('response', r => { if (r.status() >= 400) console.error(r.status(), r.url()) })
  const response = await page.goto('/movement.html')
  assert.equal(response.status(), 200)
  const seek = page.locator('#seek')
  await seek.waitFor({ timeout: 5000 })
  await page.waitForFunction(() => Number(document.querySelector('#seek').max) > 0)
  const time = async () => Number(await seek.inputValue())
  await page.check('#skeleton')
  await page.screenshot({path:'artifacts/movement/lab.png', fullPage:true})
  const start = await time()
  await page.click('#next')
  assert(await time() > start)
  await page.click('#prev')
  assert.equal(await time(), start)

  const inputs = page.locator('.motion-file')
  assert.equal(await inputs.count(), 3)
  const frames = [0, 1].map(time => ({
    time, joints: { Hips: [time, 1, 0], LeftFoot: [time, 0, 0], RightFoot: [time + 0.2, 0, 0] },
    contacts: { left: true, right: false }
  }))
  await inputs.first().setInputFiles({
    name: 'sample.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ frames }))
  })
  await page.waitForFunction(() => document.querySelector('main select').value === 'json')
  assert.match(await page.locator('main footer').nth(1).textContent(), /L down/)

  if (process.env.MOVEMENT_CLOUD) {
    const files = ['a-motion','b-motion','b-drill']
    const panels = page.locator('main section')
    for (const [i,file] of files.entries()) {
      const panel = panels.nth(i+1)
      await inputs.nth(i).setInputFiles('artifacts/movement/cloud/'+file+'.json')
      await page.waitForFunction(([i,file]) =>
        document.querySelectorAll('main select')[i].selectedOptions[0].text===file+'.json',[i,file])
      const start = panel.locator('[type=number]')
      await start.fill('12.375')
      await start.press('Enter')
    }
    const scrub = async (panel,index) => {
      await panels.nth(panel).locator('[type=range]').evaluate((slider,n)=>{
        slider.value = String(n)
        slider.dispatchEvent(new Event('input'))
      },index)
    }
    await scrub(1,13)
    assert.match(await panels.nth(1).innerText(),/Inferred pose.*12.483 s.*Inferred plant Right.*Simulated ball/)
    assert.match(await panels.nth(2).innerText(),/3.49.06 PM.mov.*10.000 s.*visibility/)
    assert.match(await panels.nth(3).innerText(),/3.48.03 PM.mov.*7.083 s/)
    await scrub(1,14)
    assert.match(await panels.nth(1).innerText(),/Simulated strike Left.*Support Right.*Ball toward player right/)
    await page.screenshot({path:'artifacts/movement/cloud.png',fullPage:true})
    for (const n of [10,11,12,10]) {
      await scrub(2,n)
      assert.equal(await panels.nth(2).locator('canvas').isVisible(),n===12)
      if (n!==12) assert.match(await panels.nth(2).innerText(),/No accepted pose/)
    }
    await page.screenshot({path:'artifacts/movement/gap.png',fullPage:true})
  }

  if (process.env.MOVEMENT_VIDEO) {
    await page.locator('#video-file').setInputFiles(process.env.MOVEMENT_VIDEO)
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2)
    await page.click('#next')
    console.log(await page.locator('#step').textContent())
    const first = await time()
    assert(first > 0)
    await page.click('#next')
    assert(await time() > first)
    await page.click('#prev')
    assert.equal(await time(), first)
    await page.click('#play')
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0.1)
    await page.click('#play')
    await page.waitForFunction(() => document.querySelector('video').paused)
    const videoTime = await page.locator('video').evaluate(video => video.currentTime)
    assert(Math.abs(videoTime - await time()) < 0.1)
    if (process.env.MOVEMENT_CLOUD) {
      await page.locator('.align button').first().click()
      await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-12.375)<.001)
      assert.match(await page.locator('main footer').nth(1).innerText(),/12.375 s/)
    }
  }
})

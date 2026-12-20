// Exercise the saved artifact with the network disconnected. Run separately
// from the headless tests so researchers need no browser to train or evaluate.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ executablePath: process.env.GAME_CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 920 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (!r.url().startsWith('file:')) errors.push(r.url()) })
  page.setDefaultTimeout(5000)
  await page.goto(new URL('viewer.html', import.meta.url).href)
  const jump = name => page.getByRole('button', { name, exact: true }).click()
  const board = page.locator('#view0')
  const text = id => page.locator('#' + id).innerText()
  const image = () => board.evaluate(c => c.toDataURL())
  await jump('Memory')
  assert.match(await text('read0'), /ago/)
  assert.match(await text('read1'), /Unknown/)
  for (const layer of ['estimate', 'memory', 'vision', 'truth']) {
    const visible = await image()
    await page.uncheck('#' + layer)
    assert.ok(visible !== await image(), 'Expected a visible change to ' + layer)
    if (layer === 'truth') assert.doesNotMatch(await text('read0'), /error/)
    await page.check('#' + layer)
  }
  await jump('Touch')
  assert.match(await text('read0'), /Boot aim.*mm/)
  assert.match(await text('read1'), /Centred/)
  await jump('End')
  assert.equal(await text('state0'), 'Retained')
  assert.equal(await text('state1'), 'Lost after control')
  await jump('Next')
  await jump('Next')
  await jump('End')
  assert.equal(await text('state0'), 'Lost after control')
  assert.equal(await text('state1'), 'Retained')
  await jump('Previous')
  await jump('Close-up')
  await page.selectOption('#subject', '9')
  for (const opponent of ['fixed', 'random', 'full']) {
    await page.selectOption('#opponent', opponent)
    assert.match(await text('read1'), /Ball/)
  }
  await page.selectOption('#metric', 'intercepted')
  assert.match(await text('chartTitle'), /Intercepted/)
  await page.selectOption('#panel', 'sensor')
  assert.match(await text('transfer'), /All three changes/)
  await page.selectOption('#panel', 'approach')
  assert.match(await text('transfer'), /1.25 m run-up/)
  await page.setViewportSize({ width: 360, height: 800 })
  for (let i = 0; i < await page.locator('#example option').count(); i++) {
    await page.selectOption('#example', String(i))
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
    await jump('End')
  }
  await jump('Replay')
  await page.waitForFunction(() => Number(document.querySelector('#seek').value) > 0)
  await jump('Pause')
  assert.deepEqual(errors, [])
  console.log('Offline replay, overlays, contact outcomes, comparisons and mobile controls passed.')
} finally {
  await browser.close()
}

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { withBrowser } from '../tools/body-browser.mjs'
import { checkPausedRestore } from './webgl-restore.mjs'
import sharp from 'sharp'
import { watch } from '../src/small-match/index.ts'
import { TICK_HZ } from '../src/types.ts'
import { sample, scenarios } from '../src/fixtures.ts'
import { recordPossession, startingWorld } from '../src/possession.ts'
import { encodeLabels } from '../src/browser-samples.ts'
import epochs from '../research/intelligence/results/epochs.json' with {type:'json'}

await withBrowser(async page => {
  // Observe the live Three.js scene without adding a production debug API.
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail}) => {
      if (detail.isScene) window.matchScene = detail
      if (detail.isWebGLRenderer) window.renderer = detail
    })
  })
  const checkPlayers = async count => {
    const rendered = await page.evaluate(() => {
      let rigs = 0
      window.matchScene.traverseVisible(object => {
        if (object.isSkinnedMesh && object.skeleton.getBoneByName('mixamorigRightFoot') &&
            object.castShadow && object.receiveShadow) rigs++
      })
      return rigs
    })
    assert.equal(rendered, count, 'The match must use a shadowed footballer rig for each player')
  }
  await page.goto('/')
  await page.waitForFunction(() => window.__MATCH__?.getState().tick > 0, undefined, {timeout:15000})
  const state = () => page.evaluate(() => window.__MATCH__.getState())
  const shot = async name => {
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    const png = await page.screenshot({path:'artifacts/' + name + '.png'})
    const bounds = await page.locator('canvas').boundingBox()
    const rgb = await sharp(png).extract({left: Math.ceil(bounds.x), top: Math.ceil(bounds.y),
      width: Math.floor(bounds.width), height: Math.floor(bounds.height)}).removeAlpha().raw().toBuffer()
    let grass = 0, amber = 0, blue = 0
    for (let i=0; i<rgb.length; i+=3) {
      const [r,g,b] = [rgb[i], rgb[i+1], rgb[i+2]]
      if (g > 75 && g > r*1.6 && g > b*1.2) grass++
      if (r > 175 && g > 120 && b < 80) amber++
      if (b > 155 && r < 75 && g < 130) blue++
    }
    console.log(name, {grass,amber,blue})
    assert(grass > rgb.length/30 && amber > 20 && blue > 20, 'Expected grass and both kits')
    return rgb
  }
  const match = watch(42)
  const first = await state()
  assert.equal(first.scenario, '3v3')
  await checkPlayers(6)
  assert.equal(first.seed, match.seed)
  assert.equal(await page.locator('#numbers button').count(), 6)
  assert(await page.locator('#panel').isHidden())
  assert(await page.locator('#event').isHidden())
  await page.click('#inspect')
  const index = match.events.findIndex(e => e.kind === 'strike')
  assert(index >= 0)
  await page.selectOption('#event', String(index))
  const tick = Math.ceil(match.events[index].time * TICK_HZ - 1e-9)
  const strike = match.frames[tick]
  const checkSharedStrike = async viewer => {
    // The panel opens before the first draw fills in the event selection.
    await viewer.waitForSelector('#panel')
    await viewer.waitForFunction(() => document.querySelector('#status').textContent === 'Paused')
    assert.equal(await viewer.inputValue('#event'), String(index))
  }
  assert.deepEqual((await state()).ball, strike.ball)
  await page.selectOption('#camera', 'Tactical')
  assert.equal((await state()).tick, tick)
  await shot('match-inspect')
  assert.equal(await page.textContent('#reason'), strike.intents[strike.players.findIndex(p =>
    p.id === match.events[index].player)].reason)
  // Both selection controls should move the plan without redrawing a still pitch.
  const selection = await page.evaluate(async () => {
    const player = document.querySelector('#subject')
    const shirts = document.querySelectorAll('#numbers button')
    const start = player.selectedIndex, next = (start + 1) % shirts.length
    const read = () => ({ position: document.querySelector('#position').textContent,
      foot: document.querySelector('#foot').outerHTML })
    const before = read()
    let draws = 0
    window.matchScene.onAfterRender = () => draws++
    player.selectedIndex = next
    player.dispatchEvent(new Event('change'))
    await new Promise(requestAnimationFrame)
    const changed = read()
    shirts[start].click()
    await new Promise(requestAnimationFrame)
    const restored = read(), still = draws
    document.querySelector('#forward').click()
    shirts[next].click()
    await new Promise(requestAnimationFrame)
    return { before, changed, restored, still, draws }
  })
  assert.notEqual(selection.changed.position, selection.before.position)
  assert.notEqual(selection.changed.foot, selection.before.foot)
  assert.deepEqual(selection.restored, selection.before)
  assert.equal(selection.still, 0)
  assert.equal(selection.draws, 1, 'A shirt click must preserve a pending step')
  assert.equal((await state()).tick, tick + 1)
  await page.selectOption('#event', String(index))
  // Use the selectable link fallback so this test never writes to the OS clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.click('#copy-frame')
  await page.goto(new URL(await page.inputValue('#frame-link')).href)
  await checkSharedStrike(page)
  assert.equal((await state()).tick, tick)
  assert((await state()).paused)
  assert.equal(await page.inputValue('#camera'), 'Tactical')
  assert.equal(await page.inputValue('#subject'), match.events[index].player)
  // Restart from a shared frame. Read kickoff before the next animation frame advances play.
  await page.selectOption('#subject', 'away-7')
  await page.selectOption('#speed', '2')
  const restart = () => page.evaluate(() => {
    document.querySelector('#apply').click()
    return window.__MATCH__.getState()
  })
  const kickoff = await restart()
  assert.equal(kickoff.tick, 0)
  assert.equal(kickoff.paused, false)
  assert.equal(kickoff.speed, 2)
  assert.deepEqual(kickoff.beliefs, match.frames[0].beliefs)
  assert.equal(new URL(page.url()).search, '?seed=42')
  assert(await page.isVisible('#panel'))
  assert.equal(await page.inputValue('#camera'), 'Tactical')
  assert.equal(await page.inputValue('#subject'), 'away-7')
  await page.selectOption('#event', String(index))
  assert.deepEqual((await state()).ball, strike.ball)
  await page.locator('#seek').press('End')
  await page.waitForFunction(() => document.querySelector('#status').textContent === 'Full time')
  assert.equal(await page.textContent('#score'), match.frames.at(-1).score.join(' - '))
  assert.equal((await state()).tick, match.frames.at(-1).tick)
  await page.click('#close')
  await page.click('#highlights')
  await page.click('#reel')
  await page.waitForSelector('#clip-badge')
  assert((await state()).tick < match.frames.at(-1).tick)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#clip-badge', {state:'hidden'})
  assert.equal((await state()).tick, match.frames.at(-1).tick)
  assert((await state()).paused)
  await page.locator('#seek').press('Home')
  await page.click('#highlights')
  assert.equal(await page.locator('#moments button').count(), 0)
  await page.keyboard.press('Escape')
  await page.click('#inspect')
  await page.fill('#seed', '43')
  await page.click('#apply')
  await page.locator('#seek').press('End')
  assert.deepEqual((await state()).ball, watch(43).frames.at(-1).ball)
  // Returning from another match's final frame must still start at the original kickoff.
  await page.fill('#seed', '42')
  assert.deepEqual(await restart(), kickoff)
  await page.selectOption('#event', String(index))
  assert.deepEqual((await state()).beliefs, strike.beliefs)
  await page.selectOption('#scenario', '?layout=possession')
  await page.waitForFunction(() => window.__MATCH__?.getState().scenario === 'possession')
  await page.evaluate(() => window.__MATCH__.pause())
  assert((await state()).paused)
  const trace = () => page.evaluate(() => window.__MATCH__.getPossession())
  const { seed: trialSeed } = await state()
  for (const y of [8, 5]) {
    const samples = recordPossession(startingWorld(trialSeed, y))
    await page.click('#reset')
    await page.evaluate(() => window.__MATCH__.step(27))
    await shot('possession-' + y)
    await page.locator('#seek').press('End')
    const replay = await trace()
    assert.equal(replay.control, samples.at(-1).control)
    assert.equal(replay.frame.tick, samples.at(-1).frame.tick)
    assert.deepEqual(replay.touches.map(t => t.player), samples.at(-1).touches.map(t => t.player))
    for (const axis of ['x', 'y', 'z']) {
      assert(Math.abs(replay.ball.position[axis] - samples.at(-1).ball.position[axis]) < 1e-8)
    }
    if (y === 8) {
      await page.click('#inspect')
      await page.selectOption('#subject', 'home-7')
      await shot('possession-inspect')
      await page.locator('#offset').fill('5')
      assert.equal((await trace()).defenderY, 5)
      await page.click('#close')
    }
  }
  // A browser can restore a range control without firing input.
  await page.evaluate(() => { document.querySelector('#offset').value = '3.75' })
  await page.click('#reset')
  assert((await state()).paused)
  assert.deepEqual((await trace()).frame, recordPossession(startingWorld(trialSeed, 3.75))[0].frame)
  await page.getByRole('button',{name:'Pass timing'}).click()
  await page.click('#example')
  const rule = await trace()
  await page.getByRole('button',{name:'Best',exact:true}).click()
  await page.locator('#seek').press('End')
  const best = await trace()
  assert.equal((await state()).seed, 12690)
  assert.deepEqual(best.timing.observed, rule.timing.observed)
  assert.equal(best.timing.selected, 1)
  assert.equal(best.control, 'home-7')
  await shot('timing-best')
  await page.evaluate(seed => window.__MATCH__.restart(seed), trialSeed)
  await page.getByRole('button',{name:'11v11'}).click()
  await page.click('#reset')
  const initial = await state()
  assert.equal(initial.tick,0)
  const before = await shot('full')
  await checkPlayers(22)
  await page.click('#step')
  assert.equal((await state()).tick,1)
  await page.evaluate(() => window.__MATCH__.step(79))
  const {paused, scenario, seed, speed, ...frame} = await state()
  assert.deepEqual(frame,sample(scenarios[0],80,seed))
  const after = await shot('moved')
  assert(!before.equals(after))
  await checkPausedRestore(page)
  await page.click('#reset')
  assert.deepEqual(await state(),initial)
  await page.locator('#seek').press('End')
  assert.equal((await state()).tick,479)
  await page.locator('#seek').press('Home')
  assert.deepEqual(await state(),initial)
  for (const layout of scenarios.slice(1)) {
    await page.getByRole('button', {name:layout.name,exact:true}).click()
    assert.equal((await state()).scenario,layout.id)
    await shot(layout.id)
  }
  await page.click('#camera')
  await page.click('#inspect')
  await page.fill('#seed','42')
  await page.click('#apply')
  assert.equal((await state()).seed,42)
  await page.selectOption('#subject','home-9')
  await shot('inspect')
  await page.click('#close')
  await page.getByRole('button',{name:'11v11'}).click()
  await page.setViewportSize({width:390,height:844})
  await shot('portrait')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.getByRole('button',{name:'2×'}).click()
  assert.equal((await state()).speed,2)
  await page.click('#play')
  await page.waitForFunction(() => window.__MATCH__.getState().tick > 2)
  // Scrubbing a shot should draw a travelled path on the pitch.
  await page.setViewportSize({width:1280, height:800})
  await page.click('a[href="/ball.html"]')
  await page.waitForFunction(() => window.__BALL__)
  await page.locator('#seek').press('PageUp')
  const shotPng = await page.locator('#pitch').screenshot({path:'artifacts/trajectory.png'})
  const pixels = await sharp(shotPng).removeAlpha().raw().toBuffer()
  let trail = 0
  for (let i = 0; i < pixels.length; i += 3) {
    if (pixels[i] > 190 && pixels[i+1] > 220 && pixels[i+2] < 115) trail++
  }
  assert(trail > 150, 'Expected a visible yellow trail after seeking')
  await checkPausedRestore(page)
  // A new shot resets playback, but only a new offset needs another contact image.
  const map = page.locator('#contact')
  const original = await map.evaluate(canvas => canvas.toDataURL())
  const resets = await map.evaluateHandle(canvas => {
    let count = 0
    new MutationObserver(records => { count += records.length }).observe(canvas, { attributeFilter:['width','height'] })
    return () => count
  })
  await page.locator('#speed').press('ArrowRight')
  assert.equal(await page.inputValue('#seek'), '0')
  assert.equal(await resets.evaluate(read => read()), 0)
  await page.locator('#side').press('End')
  assert.match(await map.getAttribute('aria-label'), /Miss/)
  const miss = await map.evaluate(canvas => canvas.toDataURL())
  assert.notEqual(miss, original)
  await map.evaluate(canvas => { canvas.width = canvas.width })
  assert.equal(await map.evaluate(canvas => canvas.toDataURL()), miss)
  // Moving within the same snapped point still resets a replay stepped mid-drag.
  const contact = await page.locator('#contact').boundingBox()
  const x = contact.x + contact.width / 2, y = contact.y + contact.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  const ready = await page.evaluate(() => window.__BALL__.getState())
  assert.equal(ready.tick, 0)
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.evaluate(() => window.__BALL__.getState().tick), 1)
  await page.mouse.move(x + 0.1, y)
  await page.mouse.up()
  assert.deepEqual(await page.evaluate(() => window.__BALL__.getState()), ready)
  await page.goto('/learn.html?seed=12690')
  assert.equal(await page.getAttribute('#wait','aria-pressed'), 'true')
  await page.locator('#timeline').press('End')
  assert.match(await page.textContent('#status'), /#7 has kept/)
  await page.locator('#epoch').fill('1')
  assert.equal(await page.getAttribute('#now','aria-pressed'), 'true')
  await page.locator('#timeline').press('End')
  assert.match(await page.textContent('#status'), /#3 has kept/)
  // Waiting is an override at epoch 1, then the model choice at epoch 55.
  await page.click('#wait')
  assert.match(await page.textContent('#branch'), /^Override/)
  const replayUpdates = await page.evaluateHandle(() => {
    const ctx = document.querySelector('#field').getContext('2d')
    const fill = ctx.fillRect.bind(ctx)
    const table = document.querySelector('#log table')
    let painted = false
    ctx.fillRect = (...args) => { painted = true; fill(...args) }
    return () => ({ painted, replaced: !table.isConnected })
  })
  await page.click('#best')
  assert.match(await page.textContent('#branch'), /^Model/)
  assert.deepEqual(await replayUpdates.evaluate(read => read()), {painted:false, replaced:false})
  await page.click('#next')
  assert.deepEqual(await replayUpdates.evaluate(read => read()), {painted:true, replaced:true})
  // Reassigning even the same width discards the canvas backing store.
  const pitch = page.locator('#field')
  await pitch.evaluate(canvas => { canvas.width = canvas.width })
  assert.equal(await pitch.evaluate(canvas => canvas.getContext('2d').getImageData(0,0,1,1).data[3]), 255)
  // Same opening, new evidence. The controller must be able to revise its plan.
  await page.goto('/?experiment=002&seed=110719')
  await page.waitForFunction(() => window.__MATCH__)
  await page.locator('#seek').press('End')
  const revised = await trace()
  assert.deepEqual(revised.timing.looks.map(d => d.start), [3,1])
  assert.equal(revised.control,'home-7')
  const replayed = await page.evaluate(() => {
    document.querySelector('#seed').value = '42'
    document.querySelector('#play').click()
    return window.__MATCH__.getState()
  })
  assert.equal(replayed.tick, 0)
  assert.equal(replayed.paused, false)
  assert.equal(await page.inputValue('#seed'), '110719')
  await page.locator('#seek').press('End')
  assert.deepEqual(await trace(), revised)
  await page.getByRole('button',{name:'One look'}).click()
  await page.locator('#seek').press('End')
  const committed = await trace()
  assert.deepEqual(committed.timing.observed,revised.timing.observed)
  assert.equal(committed.control,'away-3')

  // Keep the expected network errors off the clean page's console.
  const errors = []
  // Learn cannot initialize until its static model import finishes.
  const learn = await page.context().browser().newPage()
  learn.on('pageerror', error => errors.push(error.message))
  let models = 0
  await learn.route('**/results/epochs.json*', route => {
    if (++models > 4) return route.fulfill({ status: 500 })
    return models === 2 ? route.continue() : route.abort('connectionreset')
  })
  await learn.goto(new URL('/learn.html', page.url()).href)
  await learn.locator('#wait[aria-pressed=true]').waitFor()
  assert.equal(models, 2)
  assert.equal(await learn.locator('#unit option').count(), 16)
  await learn.reload()
  await learn.getByRole('button', { name: 'Reload' }).waitFor()
  assert.equal(models, 4)
  // A transform error belongs to Vite even before its overlay arrives.
  await learn.reload()
  assert.equal(models, 5)
  assert.equal(await learn.locator('dialog').count(), 0)
  assert.deepEqual(errors, [])
  await learn.close()

  for (const entry of ['main', 'forecast-trial']) {
    const drill = await page.context().browser().newPage()
    drill.on('pageerror', error => errors.push(error.message))
    const requests = []
    await drill.route(`**/src/${entry}.ts*`, route => {
      requests.push(route.request().url())
      return requests.length === 2 ? route.continue() : route.abort('connectionreset')
    })
    await drill.goto(page.url())
    await drill.waitForFunction(() => window.__MATCH__)
    assert.equal(await drill.locator('#speeds button').count(), 4)
    await drill.locator('#seek').press('End')
    assert.deepEqual(await drill.evaluate(() => window.__MATCH__.getPossession()), revised)
    assert.equal(requests.length, 2)
    assert.equal(requests[0], requests[1])
    await drill.reload()
    await drill.getByRole('alert').waitFor()
    assert.match(await drill.textContent('#error'), /Reload/)
    assert.equal(requests.length, 4)
    assert.equal(await drill.locator('#speeds button').count(), 0)
    assert.deepEqual(errors, [])
    await drill.close()
  }

  // Pause the standalone report at the training history, without relying on network timing.
  assert.equal(await page.getAttribute('#lesson', 'href'), '/results.html')
  const report = readFileSync('results.html', 'utf8')
  const split = report.indexOf('"steps":[')
  assert.ok(split > 0)
  await page.goto('about:blank')
  await page.evaluate(start => { document.open(); document.write(start) }, report.slice(0, split))
  const wait = page.getByRole('button', {name:'Wait 0.2 s'})
  await wait.click()
  assert.equal(await wait.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.textContent('#verdict strong'), 'Pass complete')
  await page.locator('#research > summary').click()
  assert.equal(await page.getByRole('status').isVisible(), true)
  assert.equal(await page.locator('#next').isVisible(), false)
  await page.evaluate(end => { document.write(end); document.close() }, report.slice(split))
  assert.equal(await wait.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.getByRole('status').isVisible(), false)
  assert.equal(await page.textContent('#epoch'), 'Epoch 36 / 40')
  await page.click('#next')
  assert.equal(await page.inputValue('#steps'), '1184')

  // A changed live file can have the same epoch and byte length while history is unavailable.
  const snapshots = [{...epochs[0],hits:'1'}, {...epochs[1],hits:'0'}]
  const live = {...epochs[1], id:'test', time:1, total:1, rates:snapshots.map(s=>s.reception)}
  const previous = '"watch-prev"'
  const etag = '"watch-test"'
  const validators = []
  await page.route('**/training.json', route => {
    const validator = route.request().headers()['if-none-match']
    validators.push(validator)
    if (validators.length === 1) return route.fulfill({headers:{etag:previous}, json:{...live, total:2}})
    return route.fulfill(validator === etag ? {headers:{etag}, status:304} : {headers:{etag}, json:live})
  })
  let histories = 0
  await page.route('**/steps.json', route => route.fulfill({json:++histories === 1 ? null : {id:'test', snapshots}}))
  const helper = Promise.withResolvers()
  let imports = 0
  await page.route('**/src/training-history.ts*', async route => {
    imports++
    await helper.promise
    await route.continue()
  })
  await page.goto('/watch.html?cloud=1', {waitUntil:'commit'})
  try {
    await page.locator('#grid span', {hasText:'Pass now'}).waitFor()
    assert.equal(await page.textContent('#epoch'), '1 / 2')
    assert(await page.isHidden('#review'))
    // A return during the import refreshes the live model without polling in a loop.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.locator('#epoch', {hasText:'1 / 1'}).waitFor()
    assert.equal(await page.textContent('#state'), 'FINISHED')
    assert.equal(imports, 1)
    assert.equal(histories, 0)
    assert.deepEqual(validators, [undefined, previous])
  } finally {
    helper.resolve()
  }
  // A 304 must still retry the missing steps.
  await page.locator('#review').waitFor()
  assert.equal(histories, 2)
  assert.deepEqual(validators.slice(0,3), [undefined, previous, etag])
  // A finished training replay should stay still until another epoch is selected.
  await page.locator('#grid i', {hasText:'#3 intercepted'}).waitFor()
  const idle = await page.evaluate(async () => {
    const grid = document.querySelector('#grid')
    const ctx = grid.querySelector('canvas').getContext('2d')
    const fill = ctx.fillRect.bind(ctx)
    const frame = window.requestAnimationFrame
    let requests = 0, paints = 0, mutations = 0
    window.requestAnimationFrame = callback => { requests++; return frame(callback) }
    ctx.fillRect = (...args) => { paints++; fill(...args) }
    const observer = new MutationObserver(records => { mutations += records.length })
    observer.observe(grid, {subtree:true, childList:true, attributes:true, characterData:true})
    for (let i=0; i<3; i++) await new Promise(frame)
    observer.disconnect()
    window.requestAnimationFrame = frame
    ctx.fillRect = fill
    return {requests, paints, mutations}
  })
  assert.deepEqual(idle, {requests:0, paints:0, mutations:0})
  // Selecting even the same checkpoint must start a fresh play.
  await page.click('#latest')
  await page.locator('#grid i').waitFor({state:'hidden'})

  // A partial update must be retried. Only the complete epoch survives a toggle.
  const zeros = Array(146).fill(0)
  const batch = {weights:epochs[1].weights, hits:'0', decisions:'1', loss:.5, indices:[0],
    gradient:zeros, m:zeros, v:zeros}
  let downloads = 0
  await page.route('**/updates/1', route => route.fulfill({json:{
    id:live.id, lr:.01, batches:[{...batch, step:1, indices:[0,15], gradient:++downloads === 1 ? [] : zeros},
      {...batch, step:2, hits:snapshots[1].hits}],
  }}))
  const toggle = () => page.click('#batchView > summary')
  await toggle()
  await page.getByText('Update details unavailable').waitFor()
  await toggle()
  await toggle()
  await page.getByText('Update 1 of 2').waitFor()
  await toggle()
  await page.locator('#epoch', {hasText:'1 / 1'}).waitFor()
  await toggle()
  await page.locator('#epoch', {hasText:'1/2'}).waitFor()
  assert.equal(await page.textContent('#rate'), '0%')
  assert.equal(downloads, 2)

  // A republished epoch can have the same checkpoints and different batch details.
  batch.loss = .25
  batch.hits = '1'
  await page.route('**/training.json', route => route.fulfill({json:{...live, time:2}}), {times:1})
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.locator('#epoch', {hasText:'1 / 1'}).waitFor()
  await toggle()
  await page.locator('#loss', {hasText:'0.25000'}).waitFor()
  assert.equal(downloads, 3)
  assert.equal(await page.textContent('#rate'), '100%')
  // The mirrored second example only succeeds after waiting. Both menus must keep its targets.
  await page.click('#mathView > summary')
  await page.locator('#equations', {hasText:'Training play 1000'}).waitFor()
  const targets = async () => (await page.textContent('#equations')).match(/actual [01]/g)
  assert.deepEqual(await targets(), ['actual 1','actual 1'])
  await page.selectOption('#row', '1')
  await page.selectOption('#unit', '1')
  await page.selectOption('#parameter', '2')
  assert.deepEqual(await targets(), ['actual 0','actual 1'])
  await page.click('#more')
  assert.deepEqual(await targets(), ['actual 1','actual 1'])
  assert.equal(await page.textContent('#rate'), '0%')
  await page.click('#losses')
  await page.click('#prior')
  assert.equal(await page.textContent('#rate'), '100%')
  await page.click('#back')
  await page.locator('#grid i', {hasText:'#7 received'}).waitFor()

  // Compare two epochs across an append, then displace the least recently opened one.
  const compare = await page.context().browser().newPage()
  compare.on('pageerror', error => errors.push(error.message))
  const rows = epochs.slice(0, 5).map(row => ({...row, hits:'0'}))
  let end = 2, run = 'comparison'
  const requested = []
  await compare.route('**/training.json', route => route.fulfill({json:{
    ...rows[end], id:run, total:end, time:end, rates:rows.slice(0,end+1).map(row=>row.reception),
  }}))
  await compare.route('**/steps.json', route => {
    const from = end === 3 ? Number(route.request().headers()['x-training-epochs'].split('-')[0]) : 0
    return route.fulfill({json:{id:run, from:from || undefined, snapshots:rows.slice(from,end+1)}})
  })
  await compare.route('**/updates/*', route => {
    const n = Number(route.request().url().split('/').pop())
    requested.push(n)
    return route.fulfill({json:{id:run, lr:.01, batches:[{...batch,...rows[n],step:n}]}})
  })
  const publish = async n => {
    end = n
    await compare.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await compare.waitForFunction(n => document.querySelector('#epochs').max === String(n), n)
  }
  const details = async n => {
    await compare.locator('#epochs').evaluate((slider,n) => {
      slider.value = String(n)
      slider.dispatchEvent(new Event('input'))
    }, n)
    await compare.click('#batchView > summary')
    await compare.locator('#epoch', {hasText:new RegExp('^'+n+' .*1/1$')}).waitFor()
  }
  // An old live response arrives after a tab return. Only the fresh run may
  // start a play, even when its history is slow.
  await compare.route('**/training.json', async route => {
    await compare.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await route.fulfill({json:{...live, id:'old'}})
  }, {times:1})
  const firstHistory = Promise.withResolvers()
  await compare.route('**/steps.json', async route => {
    await firstHistory.promise
    await route.fallback()
  }, {times:1})
  await compare.goto(new URL('/watch.html?cloud=1', page.url()).href, {waitUntil:'commit'})
  try {
    await compare.locator('#grid i', {hasText:'#3 intercepted'}).waitFor()
    assert.equal(await compare.textContent('#epoch'), '2 / 2')
    assert(await compare.isHidden('#review'))
  } finally {
    firstHistory.resolve()
  }
  await compare.locator('#review').waitFor()
  // Loading the same weights reveals review without starting the play again.
  await compare.evaluate(() => new Promise(requestAnimationFrame))
  assert(await compare.isVisible('#grid i'))
  await details(1)
  await details(2)
  await publish(3)
  await details(1)
  await details(3)
  await details(1)
  await details(2)
  assert.deepEqual(requested, [1,2,3,2])
  // Only the preceding row changes. The first update must start from the new total.
  rows[1].hits = '1'
  await publish(4)
  await details(2)
  assert.match(await compare.textContent('#net'), /^1 .* 0 completed/)
  // A new live run supersedes the open update even while its history is pending.
  const pendingHistory = Promise.withResolvers()
  await compare.route('**/steps.json', async route => {
    await pendingHistory.promise
    await route.fallback()
  }, {times:1})
  run = 'next'
  const replacement = publish(2)
  await compare.locator('#epoch', {hasText:'2 / 2'}).waitFor()
  assert(await compare.isHidden('#review'))
  assert(await compare.isHidden('#explain'))
  pendingHistory.resolve()
  await replacement
  await details(2)
  assert.deepEqual(requested, [1,2,3,2,2,2])

  // The old history wins the race with the return check. Only the new run
  // may consume the link, even if the old run had the requested epoch too.
  await compare.goto('about:blank')
  const confirmRun = Promise.withResolvers()
  await compare.route('**/training.json', async route => {
    await confirmRun.promise
    await route.fallback()
  })
  await compare.route('**/training.json', route => route.fulfill({
    headers:{etag:previous}, json:{...live, id:'old'},
  }), {times:1})
  await compare.route('**/steps.json', async route => {
    await compare.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await route.fulfill({json:{id:'old', snapshots}})
  }, {times:1})
  const returned = compare.waitForRequest(req => req.headers()['if-none-match'] === previous)
  await compare.goto(new URL('/watch.html?cloud=1&epoch=0', page.url()).href, {waitUntil:'commit'})
  try {
    await returned
    assert(await compare.isHidden('#review'))
    assert.equal(await compare.textContent('#grid span'), '')
  } finally {
    confirmRun.resolve()
  }
  await compare.locator('#epoch', {hasText:'0 / 2'}).waitFor()
  assert.equal(await compare.textContent('#state'), 'REVIEW')
  await compare.close()
  assert.deepEqual(errors, [])

  // The same strike must be inspectable without downloading the 3D renderer.
  const disableWebGL = once => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind !== 'webgl2') return get.call(this, kind, ...args)
      if (once) HTMLCanvasElement.prototype.getContext = get
      return null
    }
  }
  await page.addInitScript(disableWebGL)
  await page.setViewportSize({width:390, height:844})
  await page.goto(`/?seed=42&tick=${tick}&event=${index}`)
  await checkSharedStrike(page)
  assert(await page.isDisabled('#camera'))
  assert.deepEqual((await state()).ball, strike.ball)
  await shot('match-map')
  const assets = () => page.evaluate(() => performance.getEntriesByType('resource').map(r => new URL(r.name).pathname))
  assert.deepEqual((await assets()).filter(path => /\/(three[./]|motion\/)/.test(path)), [])

  // A dropped map import should preserve the replay. A lasting outage must still let us leave.
  const interrupted = await page.context().browser().newPage()
  interrupted.on('pageerror', error => errors.push(error.message))
  await interrupted.addInitScript(disableWebGL)
  let attempts = 0
  await interrupted.route('**/src/match-view/map.ts*', route =>
    ++attempts === 2 ? route.continue() : route.abort('connectionreset'))
  await interrupted.goto(page.url())
  await checkSharedStrike(interrupted)
  assert.equal(attempts, 2)
  await interrupted.reload()
  await interrupted.getByRole('alert').waitFor()
  assert.match(await interrupted.textContent('#error'), /Reload/)
  assert.equal(attempts, 4)
  await interrupted.selectOption('#scenario', 'ball.html')
  await interrupted.waitForURL('**/ball.html')
  assert.deepEqual(errors, [])
  await interrupted.close()

  // A drill needs WebGL. Show the styled explanation without loading the game.
  await page.selectOption('#scenario', '?experiment=002')
  const alert = page.getByRole('alert')
  await alert.waitFor()
  assert.match(await alert.innerText(), /WebGL 2/)
  assert.equal(await alert.evaluate(el => getComputedStyle(el).textAlign), 'center')
  assert.deepEqual((await assets()).filter(path => /\/(main\.ts|three[./]|motion\/|forecast-trial\.ts)/.test(path)), [])
  await page.getByRole('link', {name:'Ball Lab'}).click()
  await page.waitForURL('**/ball.html')

  // The first context request fails. Recover a dropped stylesheet before
  // probing again, but keep the reload message readable on a lasting outage.
  const retry = await page.context().browser().newPage()
  retry.on('pageerror', error => errors.push(error.message))
  await retry.addInitScript(disableWebGL, true)
  let styles = 0
  await retry.route('**/src/style.css*', route =>
    ++styles === 2 ? route.continue() : route.abort('connectionreset'))
  await retry.goto(new URL('/?layout=possession', page.url()).href)
  await retry.waitForFunction(() => window.__MATCH__?.getState().scenario === 'possession')
  assert.equal(styles, 2)
  await retry.reload()
  await retry.getByRole('alert').waitFor()
  assert.equal(styles, 4)
  assert.match(await retry.innerText('#error'), /Reload/)
  assert.equal(await retry.locator('#error').evaluate(el => getComputedStyle(el).colorScheme), 'dark')
  assert.deepEqual(errors, [])
  await retry.close()

  // Return to a completed review before its idle timer fires. More returns
  // during the same request should cause just one follow-up after the 304.
  await page.goto('about:blank')
  await page.clock.install({time: 0})
  await page.clock.pauseAt(60000)
  const linked = Promise.withResolvers()
  await page.route('**/steps.json', async route => {
    await linked.promise
    await route.fallback()
  }, {times:1})
  const loading = page.waitForRequest('**/steps.json')
  await page.goto('/watch.html?cloud=1&epoch=0')
  await loading
  await page.clock.runFor(500)
  assert.equal(await page.textContent('#grid span'), '')
  linked.resolve()
  await page.locator('#review').waitFor()
  const immediate = await page.evaluate(tag => {
    window.polls = 0
    window.fetch = async () => {
      window.polls++
      return new Response(null, {status:304, headers:{etag:tag}})
    }
    for (let i=0; i<3; i++) document.dispatchEvent(new Event('visibilitychange'))
    return window.polls
  }, etag)
  assert.equal(immediate, 1)
  await page.clock.runFor(1)
  assert.equal(await page.evaluate(() => window.polls), 2)
  await page.clock.fastForward(2400)
  assert.equal(await page.evaluate(() => window.polls), 2)
  await page.clock.runFor(100)
  assert.equal(await page.evaluate(() => window.polls), 3)
  assert.equal(await page.textContent('#epoch'), '0 / 1')

  // Reset got the old HTML before an edit. The server no longer vouches
  // for that stamp, even though the saved outcomes have a valid checksum.
  await page.addInitScript(value => {
    Object.defineProperty(navigator, 'hardwareConcurrency', {value:1})
    sessionStorage.setItem('watch:validation', 'old:' + value)
    document.addEventListener('readystatechange', () => {
      document.head.insertAdjacentHTML('beforeend', '<meta name="watch-revision" content="old">')
    }, {once:true})
  }, encodeLabels({first:12000, labels:'0'.repeat(400)}))

  // The header accepts input before the simulator and its dependencies arrive.
  const loadWatch = Promise.withResolvers()
  await page.route('**/src/watch.ts*', async route => {
    await loadWatch.promise
    await route.continue()
  }, {times:1})
  await page.goto('/watch.html', {waitUntil:'commit'})
  try {
    await page.locator('script[src*="/src/watch.ts"]').waitFor({state:'attached'})
    await page.dispatchEvent('#pause', 'click')
    await page.dispatchEvent('#trace summary', 'click')
    assert.equal(await page.textContent('#state'), 'PAUSED')
  } finally {
    loadWatch.resolve()
  }
  await page.waitForLoadState('domcontentloaded')
  assert.equal(await page.getAttribute('#pause', 'aria-label'), 'Resume training')
  assert.ok(await page.locator('#trace').evaluate(trace => trace.open))
  assert.equal(await page.textContent('#state'), 'PAUSED')
  await page.dispatchEvent('#pause', 'click')
  await page.clock.runFor(1)
  await page.locator('#review').waitFor({timeout:5000})
  assert.equal(await page.textContent('#epoch'), '0 / 60')

  // A background tab can defer timers from the very first validation batch.
  await page.goto('/watch.html?trace')
  await page.locator('#review').waitFor({timeout:5000})
  assert.equal(await page.textContent('#epoch'), '0 / 60')
  assert.ok(parseFloat(await page.textContent('#rate')) > 0)
  await page.dispatchEvent('#pause', 'click')
  await page.dispatchEvent('#latest', 'click')
  assert.equal(await page.textContent('#state'), 'PAUSED')
  await page.clock.fastForward(3000)
  assert.equal(await page.textContent('#count'), '')
  // Reviewing a play can wake the field without waking training.
  await page.dispatchEvent('#epochs', 'input')
  const field = () => page.locator('#grid canvas').evaluate(canvas => canvas.toDataURL())
  await page.clock.runFor(64)
  const firstFrame = await field()
  await page.clock.runFor(64)
  assert.notEqual(await field(), firstFrame)
  assert.equal(await page.textContent('#count'), '')
  await page.dispatchEvent('#pause', 'click')
  await page.clock.resume()
  await page.locator('#count', {hasText:'Step 8 / 8'}).waitFor()
  assert.equal(await page.textContent('#epoch'), '0 / 60')
  assert.equal(await page.textContent('#state'), 'REVIEW')

  // Let the next epoch come due while paused. Three quick toggles must wake it just once.
  await page.dispatchEvent('#pause', 'click')
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 3100))
  assert.equal(await page.textContent('#count'), 'Step 8 / 8')

  // Latest replaces the inspected play even while paused, then the field stays still.
  const inspected = await page.textContent('#grid span')
  const inspectedFrame = await field()
  await page.dispatchEvent('#latest', 'click')
  await page.clock.runFor(64)
  assert.equal(await page.textContent('#epoch'), '1 / 60')
  assert.notEqual(await page.textContent('#grid span'), inspected)
  const pausedFrame = await field()
  assert.ok(pausedFrame !== inspectedFrame)
  await page.clock.runFor(64)
  assert.ok(await field() === pausedFrame)
  assert.equal(await page.textContent('#state'), 'PAUSED')
  assert.equal(await page.textContent('#count'), 'Step 8 / 8')
  await page.dispatchEvent('#back', 'click')

  await page.evaluate(() => {
    const pause = document.getElementById('pause')
    for (let i = 0; i < 3; i++) pause.click()
  })
  await page.clock.runFor(50)
  assert.equal(await page.textContent('#count'), 'Step 16 / 16')
  assert.equal(await page.textContent('#epoch'), '0 / 60')

  // A short pause during the dwell must neither advance nor reset its deadline.
  await page.dispatchEvent('#pause', 'click')
  await page.clock.fastForward(2000)
  await page.dispatchEvent('#pause', 'click')
  await page.clock.fastForward(800)
  assert.equal(await page.textContent('#count'), 'Step 16 / 16')
  await page.clock.fastForward(200)
  assert.equal(await page.textContent('#count'), 'Step 24 / 24')
}, undefined, { software: true })

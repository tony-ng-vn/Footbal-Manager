// Extra, independent check of the lead's existing guide. Only the one lab
// hardware admission is used. No launch, imports or links from the live page.
import { join } from 'node:path'
import { readFileSync,writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
const {L,P,F}=process.env
const out=join(L,'evidence/browser')
const {verifyPage}=await import(pathToFileURL(join(process.cwd(),F,'hardware-check.mjs')))
const guidePath=join(P,'Start here.html')
const digest=()=>createHash('sha256').update(readFileSync(guidePath)).digest('hex')

async function guide(context,check,report) {
  const start=performance.now()
  const rows=[],errors=[],decoders=[],protocols=new Set()
  const add=report.guide={sha256:digest(),rows,errors,decoders}
  let page
  try {
    page=await context.newPage()
    page.setDefaultTimeout(1100)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>protocols.add(new URL(r.url()).protocol))
    const cdp=await context.newCDPSession(page)
    cdp.on('Media.playerPropertiesChanged',({properties})=>{
      for(const {name,value} of properties) if(/VideoDecoderName|PlatformVideoDecoder/.test(name))
        decoders.push({name,value})
    })
    await cdp.send('Media.enable').catch(()=>{})
    await page.goto(pathToFileURL(guidePath).href,{timeout:1900})
    const films=page.locator('#films button')
    const jumps=page.locator('#jump button')
    add.buttons=await films.count()
    const read=()=>page.evaluate(()=>{
      const v=document.querySelector('#movie')
      return {source:v.currentSrc?decodeURIComponent(new URL(v.currentSrc).pathname.split('/').slice(-2).join('/')):'',
        selected:v.currentSrc===document.getElementById('file').href,ready:v.readyState,duration:v.duration,
        time:v.currentTime,paused:v.paused,ended:v.ended,width:v.videoWidth,height:v.videoHeight,
        warning:!document.getElementById('warning').hidden,error:v.error?.code??null}
    })
    for(let i=0;i<3;i++) {
      if(performance.now()-start>4800) { errors.push('Guide time limit');break }
      const row={index:i}
      rows.push(row)
      try {
        await films.nth(i).click()
        row.tab=await films.nth(i).innerText()
        row.initial=await read()
        const target=jumps.nth(i===0?2:1)
        row.seconds=parseFloat(await target.locator('.stamp').textContent())
        await target.click()
        await page.waitForFunction(seconds=>{
          const v=document.getElementById('movie')
          return v.error || (v.readyState>=2 && v.paused && !v.seeking && Math.abs(v.currentTime-seconds-.006)<.025)
        },row.seconds)
        row.seek=await read()
        if(row.seek.error) throw Error('Native video error '+row.seek.error)
        await page.evaluate(()=>{void document.getElementById('movie').play().catch(()=>{})})
        await page.waitForFunction(t=>document.getElementById('movie').currentTime>t+.08,row.seek.time)
        row.native=await read()
        await page.evaluate(()=>{
          const v=document.getElementById('movie')
          v.currentTime=v.duration-.09
        })
        await page.waitForFunction(()=>document.getElementById('movie').ended)
        row.end=await read()
        await page.evaluate(()=>{void document.getElementById('movie').play().catch(()=>{})})
        await page.waitForFunction(()=>{
          const v=document.getElementById('movie')
          return !v.paused && !v.ended && v.currentTime>.08 && v.currentTime<1
        })
        row.replay=await read()
        await page.evaluate(()=>document.getElementById('movie').pause())
        row.ok=row.initial.paused && row.seek.selected && row.seek.paused && !row.seek.warning &&
          row.native.selected && !row.native.paused && row.native.time>row.seek.time &&
          row.end.ended && row.replay.selected && !row.replay.paused && !row.replay.warning &&
          row.seek.source===row.replay.source
        if(!row.ok) errors.push('Guide playback condition failed for '+row.tab)
      } catch(error) {
        errors.push(String(error.message).slice(0,250))
        row.atFailure=await read().catch(()=>null)
      }
      check()
    }
    if(performance.now()-start<4200) {
      await films.nth(0).click()
      await page.locator('#start').click()
      await page.waitForFunction(()=>document.getElementById('movie').currentTime>.06)
      add.cover=await read()
      await page.evaluate(()=>document.getElementById('movie').pause())
    }
    add.protocols=[...protocols]
    add.distinct=new Set(rows.map(r=>r.seek?.source).filter(Boolean)).size
    add.ok=add.buttons===3 && add.distinct===3 && rows.every(r=>r.ok) && !errors.length &&
      [...protocols].every(s=>s==='file:' || s==='data:')
  } catch(error) {errors.push(String(error.message).slice(0,300))}
  finally {
    await page?.close().catch(()=>{})
    add.closed=page?.isClosed()
    add.unchanged=add.sha256===digest()
    add.ms=performance.now()-start
    writeFileSync(join(out,'guide.json'),JSON.stringify(add,null,2)+'\n',{flag:'wx'})
    console.log('Guide',add.ok,'distinct',add.distinct,'ms',add.ms,'errors',add.errors)
  }
}

await verifyPage(join(L,'Play the duel.html'),join(L,'evidence/proof.json'),out,guide)

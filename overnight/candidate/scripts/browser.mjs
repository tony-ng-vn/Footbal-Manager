// One authorized isolated test. Use only with the Watch hardware guard and
// shared process limiter. Read the real UI, never a user profile or server.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { hardware } from '../watch/hardware.mjs'
import { film } from '../watch/film.mjs'
import { displayRadius } from '../../../src/match-view/stage.ts'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { session } from './record.ts'
import { chapters, clock, cueAt, shirt, timeAt } from './cues.ts'
import { orientation } from './view.ts'
import { hash } from './evidence.mjs'

const [dir,attempt]=process.argv.slice(2)
assert.ok(dir && ['1','2'].includes(attempt))
assert.equal(process.env.CANDIDATE_HARDWARE,'assigned')
const sha = x=>createHash('sha256').update(x).digest('hex')
const file=join(dir,'Player Lab.html'), video=join(dir,'Player Lab.mp4')
const out=name=>join(dir,'browser'+attempt+'-'+name)
const parity=JSON.parse(await readFile(join(dir,'parity-'+process.env.PARITY+'.json')))
const report={ label:'Joint', protocol:'file:', offline:true, checks:[], playback:[],
  htmlSha256:sha(await readFile(file)), maxBallError:0,maxBodyError:0,maxSpinError:0,samples:0 }
assert.equal(report.htmlSha256,parity.htmlSha256)
const lab=session(), { replay:r }=lab
const spin=orientation(lab)
const chaptersHere=chapters(lab)
report.seed=r.seed

function compare(state,at,id,event) {
  const cue=cueAt(r,id,at,event), pose=lab.reel.pose(at)
  assert.equal(state.stamp,clock(at))
  assert.equal(state.id,id)
  assert.equal(state.tick,cue.tick)
  assert.equal(state.event,cue.latest)
  assert.equal(state.tag,shirt(id))
  assert.equal(state.positions.length,22)
  const bodyError=Math.max(...pose.players.map((p,i)=>Math.hypot(p.x-state.positions[i][0],p.y-state.positions[i][1])))
  const ball=pose.ball,q=spin(at).toArray()
  const ballError=Math.hypot(state.ball[0]-ball.x,state.ball[2]-ball.y,state.ball[1]-displayRadius-ball.z)
  const spinError=Math.max(...q.map((v,i)=>Math.abs(v-state.spin[i])))
  report.maxBallError=Math.max(report.maxBallError,ballError)
  report.maxBodyError=Math.max(report.maxBodyError,bodyError)
  report.maxSpinError=Math.max(report.maxSpinError,spinError)
  assert.ok(ballError<1e-6&&bodyError<1e-6&&spinError<1e-6,JSON.stringify({at,bodyError,ballError,spinError}))
  assert.equal(state.overflow,0)
  assert.ok(state.inside,'Label outside the pitch at '+at)
  if (state.inspect) {
    assert.equal(state.request.toLowerCase(),cue.request.action)
    assert.equal(state.name,lab.config.teams[cue.self.team].roster.find(x=>x.number===cue.self.number).name)
    assert.equal(state.sight,({seen:'Ball in sight',last:'Last seen '+cue.sight.age?.toFixed(2)+' s ago',
      unknown:'No ball in memory',announced:'Restart announced'})[cue.sight.kind])
    assert.equal(state.spot,['seen','last'].includes(cue.sight.kind))
    assert.equal(state.next,String(cue.next))
  }
  report.samples++
}
try {
  await hardware(report,async(page,check)=>{
    const t0=performance.now()
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('#lab:not([hidden]),[role=alert]',{timeout:9000})
    assert.ok(await page.locator('#status').isHidden(),await page.textContent('#status'))
    report.readyMs=Math.round(performance.now()-t0)
    report.scene=await page.evaluate(()=>{
      const by=id=>document.getElementById(id)
      const players=[],balls=[]
      window.scene.traverse(o=>{
        if (o.isSkinnedMesh && o.skeleton.getBoneByName('mixamorigRightFoot')) players.push(o)
        if (o.name==='Match ball') balls.push(o)
      })
      window.snapshot=()=>{
        const pitch=by('pitch').getBoundingClientRect(),tag=by('tag').getBoundingClientRect()
        return { stamp:by('stamp').textContent,id:by('player').value,tick:+by('lab').dataset.tick,event:+by('lab').dataset.event,
          inside:tag.left>=pitch.left-1&&tag.top>=pitch.top-1&&tag.right<=pitch.right+1&&tag.bottom<=pitch.bottom+1,
          tag:by('tag').textContent,inspect:!by('details').hidden,request:by('request').textContent,
          name:by('identity').textContent,sight:by('sight').textContent,spot:by('spot').getAttribute('visibility')==='visible',
          next:by('next').dataset.index,overflow:document.documentElement.scrollWidth-innerWidth,
          positions:players.map(p=>[p.position.x,p.position.z]),ball:balls[0].position.toArray(),spin:balls[0].quaternion.toArray() }
      }
      return { players:players.length,balls:balls.length,bones:players.reduce((s,p)=>s+p.skeleton.bones.length,0),
        renderer:window.pitchRenderer,scale:devicePixelRatio,viewport:[innerWidth,innerHeight] }
    })
    assert.deepEqual([report.scene.players,report.scene.balls,report.scene.scale],[22,1,1])
    const shot=async name=>writeFile(out(name+'.jpg'),await page.screenshot({type:'jpeg',quality:91}),{flag:'wx'})
    const take=async(name,id,at,event)=>{
      const state=await page.evaluate(()=>window.snapshot())
      report.checks.push({name,id,at,stamp:state.stamp,tick:state.tick,sight:state.inspect?state.sight:undefined,
        action:state.inspect?state.request:undefined,latest:state.event})
      compare(state,at,id,event)
    }
    const mark=label=>page.getByRole('button',{name:label,exact:true}).click()
    const select=value=>page.selectOption('#passage',String(value))
    const [first,second]=lab.plays
    await take('First touch',first.player,timeAt(first.contact),r.events.indexOf(first.contact))
    await shot('watch')
    await page.click('#inspect')
    await take('Private reading',first.player,timeAt(first.contact),9)
    await shot('inspect')
    await page.click('#perspective')
    await take('Same time, challenger',first.defender,timeAt(first.contact),9)
    await page.click('#perspective')
    await mark('Support')
    await take('Off the ball',first.player,first.support)
    await mark('Pass out')
    await take('Pass out',first.player,timeAt(first.strike),13)
    await page.locator('#stories button').nth(1).click()
    await mark('Challenge')
    await take('Loss',second.player,timeAt(second.loss.take),15)
    await shot('loss')
    await page.click('#next')
    await take('Next contact',second.player,timeAt(r.events[16]),16)
    await page.click('#next')
    await take('Control',second.player,timeAt(second.loss.control),17)
    await page.click('#step')
    await page.click('#step')
    await page.click('#step')
    await page.click('#step')
    await take('Expired sighting',second.player,222)
    await page.click('#back')
    await take('Prior sample',second.player,221)
    const miss=chaptersHere.findIndex(c=>c.miss?.player===second.defender)
    await select(miss)
    await take('Unfulfilled pass request',second.defender,chaptersHere[miss].miss.end)
    assert.match(await page.textContent('#latest'),/No contact on ticks 203-210/)
    await shot('request')
    await page.click('#step')
    await take('Request withdrawn',second.defender,211)
    await page.click('#next')
    await take('Later power',second.defender,timeAt(second.loss.take),15)
    await page.click('#about')
    const download=page.waitForEvent('download')
    await page.click('#save')
    const saved=JSON.parse(await readFile(await (await download).path(),'utf8'))
    assert.deepEqual(saved.fixture,lab.config)
    assert.equal(hash(saved.events),hash(r.events))
    report.export={actualEventHash:hash(saved.events),events:saved.events.length,settings:hash(saved.fixture)}
    await page.click('#jump-change')
    await take('Changed receiver',r.events[20].player,timeAt(r.events[20]),20)
    await page.selectOption('#camera','high')
    await take('High angle',r.events[20].player,timeAt(r.events[20]),20)
    await select('event-0')
    await take('Public restart',r.events[0].player,0,0)
    await select(0)
    await page.selectOption('#camera','follow')
    check()
    for (const rate of [1,.25]) {
      await mark('Support')
      await page.selectOption('#rate',String(rate))
      const result=await page.evaluate(async()=>{
        const play=document.getElementById('play')
        const stamp=()=>parseFloat(document.getElementById('stamp').textContent)
        play.click()
        let last=await new Promise(requestAnimationFrame),ms=0
        const first=stamp()
        while(ms<160) {
          const next=await new Promise(requestAnimationFrame)
          ms+=Math.min(125,next-last)
          last=next
        }
        play.click()
        return { ms, simulated:stamp()-first }
      })
      report.playback.push({rate,...result})
      assert.ok(Math.abs(result.simulated-rate*result.ms/1000)<.001)
    }
    await page.setViewportSize({width:390,height:844})
    await select(1)
    await take('Phone width',second.player,timeAt(second.contact),14)
    await shot('narrow')
    await page.setViewportSize({width:1200,height:750})
    await page.click('#watch')
    await page.evaluate(()=>{
      document.activeElement?.blur()
      window.scrollTo(0,0)
      // Exercise the same controls a viewer uses. The first clip stays
      // quiet. Open Inspect for the second situation and the slow replay.
      const by=id=>document.getElementById(id)
      window.movie=[]
      let scheduled
      function afterDraw() {
        window.movie.push(window.snapshot())
        if (by('lab').dataset.state==='playing') scheduled=requestAnimationFrame(afterDraw)
      }
      by('passage').addEventListener('change',()=>{
        cancelAnimationFrame(scheduled)
        by(by('passage').value==='0'?'watch':'inspect').click()
      })
      by('play').addEventListener('click',()=>{ scheduled=requestAnimationFrame(afterDraw) })
    })
    assert.deepEqual(report.errors,[])
    check()
    await film(page,lab,report,video,check)
    const frames=await page.evaluate(()=>window.movie)
    assert.equal(frames.length,report.movie.frames)
    let i=0
    for (const shot of report.movie.plan) for (let k=1;k<=shot.frames;k++) {
      const state=frames[i++]
      assert.equal(state.inspect,shot.passage!==0)
      compare(state,shot.start+k*shot.rate*hz/report.movie.fps,shot.player)
    }
    report.checkedMovieFrames=i
    report.videoSha256=sha(await readFile(video))
  })
  report.closed=true
} catch (e) {
  report.failure=String(e.stack).slice(0,1100)
  process.exitCode=1
} finally {
  console.log(JSON.stringify(report,null,2))
}

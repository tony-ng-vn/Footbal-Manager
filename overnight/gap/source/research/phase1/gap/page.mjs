import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {camera,certify,W,H} from './projection.mjs'
import {check} from './inputs.mjs'

const source=readFileSync(new URL('page.html',import.meta.url),'utf8')
const fmt=n=>n.toFixed(3)
const pos=point=>point.slice(0,2).map(fmt).join(' ')
const svg=body=>`<svg aria-hidden="true" viewBox="0 0 ${W} ${H}" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

// Orthographic projection of an XY disc. It is not a sphere or a shoe.
function proxy(m,c) {
  const center=[...m.proxyXY,0], [x,y]=c.project(center)
  const matrix=[c.x[0],-c.y[0],c.x[1],-c.y[1]].map(k=>fmt(k*c.scale*m.proxyRadius))
  const transform=`matrix(${matrix.join(' ')} ${fmt(x)} ${fmt(y)})`
  const circle=`<circle transform="${transform}" r="1" vector-effect="non-scaling-stroke"`
  return `<g stroke="#9a4b00">
    ${circle} stroke="white" stroke-width="3.8" opacity=".88" fill="#f7ae36" fill-opacity=".15"/>
    ${circle} stroke-width="2.2" stroke-dasharray="4.5 4.5"/>
    <circle cx="${fmt(x)}" cy="${fmt(y)}" r="4.4" fill="#b35400" stroke="white" stroke-width="2"/>
  </g>`
}
function circle([x,y],radius,color) {
  return `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(radius)}" fill="${color}" stroke="#fff" stroke-width="2"/>`
}
function label(x,y,text,color,anchor='middle',size=17) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" stroke="#edf4ef" stroke-width="4" paint-order="stroke" font-size="${size}" font-weight="680">${text}</text>`
}
function guide(d,color,width=1.8) {
  return `<path d="${d}" stroke="white" stroke-width="${width+2}" opacity=".85"/><path d="${d}" stroke="${color}" stroke-width="${width}"/>`
}
function dimension(r) {
  const s=r.states.gait, [x,y]=s.shoe, [end,z]=s.ballEdge
  const mid=(x+end)/2, top=y-52, color='#00645f'
  check(y,z)
  check((end-x)/r.scale*1000,s.actualGapMm,1e-6)
  return guide(`M${fmt(x)} ${fmt(y)}V${top-6} M${fmt(end)} ${fmt(z)}V${top-6}`,color,1.4)
    +guide(`M${fmt(x)} ${top}H${fmt(end)}`,color,2.5)
    +circle(s.shoe,4.6,color)+circle(s.ballEdge,4.6,color)
    +label(fmt(mid),top-11,`${(s.actualGapMm/10).toFixed(1)} cm gap`,color,'middle',20)
}
function toe(m,r) {
  const [x,y]=r.marker, rad=m.markerRadius*r.scale
  return `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(rad)}" stroke="white" stroke-width="4.5"/>
    <circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(rad)}" stroke="#005fc4" stroke-width="2.5" fill="#0478db" fill-opacity=".13"/>`+circle(r.marker,4.1,'#005fc4')
}
function art(mode,m,c,r,bytes) {
  const a=r.states[mode], b=a.displayBall
  const descriptions={
    stock:'The replay places the right boot against the ball at the event. The amber outline marks the original contact disc on the pitch.',
    gait:'With unassisted gait the right shoe is 396.422 mm from the ball. A blue circle shows the independent toe marker. The amber disc stays by the ball.',
    noEvents:'The same replay without contact cues leaves both boots clear. The left shoe is closest, 370.042 mm away in three dimensions.'
  }
  let annotations=''
  const scale=`M25 322v6m0 -3h${r.pxPer100mm}m0 -3v6`
  annotations+=guide(scale,'#354e50',2.2)+label(76,330,'10 cm','#354e50','start',15)
  if (mode==='stock') {
    const [x,y]=r.proxy
    annotations+=guide(`M25 216H148L${fmt(x-39)} ${fmt(y)}`,'#9a4b00')
      +label(25,204,'Game disc','#8a4300','start',19)
      +guide(`M${fmt(b[0])} ${fmt(b[1]+r.diameter/2)}v12`,'#253b42',1.5)
      +label(fmt(b[0]),335,'Ball','#253b42')
  } else if (mode==='gait') {
    annotations+=toe(m,r)+dimension(r)
  } else {
    const focus=a.shoe
    annotations+=guide(`M${pos(focus)}L${fmt(focus[0]-55)} ${fmt(focus[1]+39)}H210`,'#00645f')
      +circle(focus,4.8,'#00645f')+label(208,221,'Closest shoe','#00645f','start')
  }
  return `<div class="scene">
        ${svg(proxy(m,c))}
        <img width="${W*2}" height="${H*2}" src="data:image/png;base64,${bytes.toString('base64')}" alt="${descriptions[mode]}">
        ${svg(annotations)}
      </div>`
}

export function html(d,images) {
  const c=camera(d.measurement), r=certify(d,c)
  const {incident:m,reference:v,cases:{original:p}}=d.measurement
  const [marker]=m.markers
  const control=p.noEvents.physical
  assert.equal(marker.side,'Right')
  assert.equal(marker.part,'toe')
  assert.equal(p.gait.physical.nearest.body.material,'socks')
  assert.equal(p.stock.physical.side,'Right')
  assert.equal(control.side,'Left')
  assert.equal(p.gait.physical.side,'Right')
  assert.equal(fmt(p.gait.physical.shoeGapMm),'396.422')
  assert.equal(fmt(control.shoeGapMm),'370.042')
  assert.equal(fmt(marker.gapMm),'404.209')
  const ahead=m.proxyXY.map((v,i)=>v-p.gait.position[i])
  const distance=Math.hypot(...ahead)
  const [x,y]=ahead.map(v=>v/distance)
  const [tx,ty]=marker.point.map((v,i)=>v-p.gait.position[i])
  const forward=100*(x*tx+y*ty), right=100*(x*ty-y*tx)
  check(forward,18.1832,.001)
  check(right,41.5518,.001)
  const notes=`<p><strong>One instant.</strong>
      Both views use the original pass from Away 11.
      The comparison stops at ${m.time} s, step ${m.step} plus ${m.fraction}, on a receive request with zero swing.</p>
    <p><strong>What counted.</strong>
      The game used one disc with a ${Math.round(m.proxyRadius*1000)} mm radius and checked the height separately.
      Its centre came within ${m.sweptDistanceMm} mm of the ball centre on the pitch, the sum of the two radii.
      The game uses this one proxy for either foot.</p>
    <p><strong>Where the foot went.</strong>
      The disc was straight ahead.
      The unassisted right toe marker was ${forward.toFixed(1)} cm ahead of the player and ${right.toFixed(1)} cm to his right.</p>
    <p><strong>Two ball heights.</strong>
      All captions use the recorded ball centre, 110 mm above the pitch.
      The replay draws the ball ${fmt(v.heightOffsetMm)} mm higher.
      At that height the modelled right shoe overlaps the ball by ${fmt(-p.stock.visibleShoeMm)} mm, too little to distinguish on screen.</p>
    <p><strong>Two ways to remove assistance.</strong>
      Removing this one cue gave the same pose as clearing all replay cues.
      The replay still adjusts foot placement, leaving the nearer left shoe ${fmt(control.shoeGapMm)} mm clear.
      The unassisted stride uses the recorded run at 120 Hz without those replay adjustments.</p>
    <p><strong>What was measured.</strong>
      The shoe gap is the shortest 3D distance from either boot surface to the ball surface.
      In the unassisted pose the nearest other material was the sock, ${fmt(p.gait.physical.nonShoeGapMm)} mm clear.
      The blue toe marker is a separate sphere with a 55 mm radius.</p>
    <p>Both views project the original full-detail model on fa0d8af with the same camera and scale.
      They explain one replay and cannot establish real physical contact or what happens next.</p>`
  check(d.measurement.incident.time,6.050787320338174,0)
  check(m.sweptDistanceMm,210,1e-6)
  check(1000*distance,400,.01)
  const body=source.replace('{{notes}}',notes)
    .replace('{{overlap}}',fmt(-p.stock.physical.shoeGapMm))
    .replace('{{shoe}}',fmt(p.gait.physical.shoeGapMm))
    .replace('{{marker}}',fmt(marker.gapMm))
    .replace('{{control}}',fmt(control.shoeGapMm))
    .replace('{{right}}',fmt(control.nearest.Right.gapMm))
    .replace(/\{\{(stock|gait|noEvents)\}\}/g,(_,mode)=>art(mode,m,c,r,images[mode]))
  assert(!body.includes('{{'))
  return body
}

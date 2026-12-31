import type { Frame } from './types.ts'
import type { Sample } from './possession.ts'

// Selections replace the painter on the same canvas. Keep only its latest
// skipped draw, including a paused seek or the end of a replay.
const offscreen = new WeakMap<Element, (() => void) | undefined>()

function reveal(canvas: Element) {
  const draw = offscreen.get(canvas)
  offscreen.delete(canvas)
  draw?.()
}

const visibility = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) reveal(target)
    else offscreen.set(target, undefined)
  }
})

// Intersection notifications can follow the first visible frame. Check
// hidden fields on viewport changes and panel toggles, outside playback.
function moved() {
  for (const canvas of document.getElementsByTagName('canvas')) {
    if (!offscreen.has(canvas)) continue
    const { top, bottom, left, right } = canvas.getBoundingClientRect()
    if (bottom > 0 && top < innerHeight && right > 0 && left < innerWidth) reveal(canvas)
  }
}

if (visibility) {
  window.addEventListener('scroll', moved)
  window.addEventListener('resize', moved)
  document.addEventListener('toggle', moved, true)
}

// Fit the entire play once so camera motion cannot obscure a change of direction.
export function drawPossession(canvas: HTMLCanvasElement, run: Sample[]) {
  let width = 24
  for (const { frame } of run) for (const p of [...frame.players, frame.ball]) {
    width = Math.max(width, 2 * Math.abs(p.x) + 3, 4 * Math.abs(p.y) + 6)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / 500, 0, 0)
  visibility?.observe(canvas)
  function paint(frame: Frame) {
    const tick = Math.floor(frame.tick)
    const X=(x:number)=>500+x*1000/width, Y=(y:number)=>250+y*1000/width
    const dot=(x:number,y:number,r:number,color:string)=>{
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.fillStyle=color
      ctx.fill()
    }
    ctx.fillStyle='#14674f'
    ctx.fillRect(0,0,1000,500)
    ctx.fillStyle='#ffffff08'
    for(let x=0;x<1000;x+=200) ctx.fillRect(x,0,100,500)
    ctx.strokeStyle='#ffffff45'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.arc(500,250,9150/width,0,Math.PI*2)
    ctx.moveTo(500,0)
    ctx.lineTo(500,500)
    ctx.stroke()
    dot(500,250,5,'#ffffff80')
    for(let i=Math.max(0,tick-11);i<tick;i++){
      const b=run[i].frame.ball
      dot(X(b.x),Y(b.y),7-(tick-i)*.45,'#fff9')
    }
    for(const p of frame.players){
      const x=X(p.x), y=Y(p.y)
      dot(x+4,y+7,27,'#05231b70')
      dot(x,y,27,'#092c26')
      dot(x,y,24,p.team?'#83baff':'#ffd24e')
      ctx.font='bold 28px system-ui'
      ctx.fillStyle='#10201e'
      ctx.textAlign='center'
      ctx.fillText(String(p.number),x,y+10)
    }
    dot(X(frame.ball.x),Y(frame.ball.y),14,'#13372e')
    dot(X(frame.ball.x),Y(frame.ball.y),11,'white')
  }

  // A paused selection can stop at its opening frame. Paint it immediately
  // and discard any pending draw from the preceding play.
  let first = true
  return (frame: Frame) => {
    if (offscreen.has(canvas)) {
      offscreen.set(canvas, first ? undefined : () => paint(frame))
      if (!first) return
    }
    first = false
    paint(frame)
  }
}

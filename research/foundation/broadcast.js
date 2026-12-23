import { Archive } from '../../src/eleven/recording.ts'
import { reference } from '../../src/eleven/match.ts'
import { presentation } from '../../src/eleven-view/presentation.ts'
import { ready } from '../../src/body/detail.ts'
await ready
const out = document.createElement('canvas')
out.width = 1536
out.height = 480
const ctx = out.getContext('2d')
const draws = []
for (const i of [0, 2]) {
  const archive = new Archive()
  archive.append(
    JSON.parse(await (await fetch('/packet' + i + '.json')).text(), (_, v) =>
      v?.bytes && v.type
        ? new globalThis[v.type](Uint8Array.from(atob(v.bytes), (c) => c.charCodeAt(0)).buffer)
        : v,
    ),
  )
  const canvas = document.body.appendChild(document.createElement('canvas'))
  canvas.style = 'width:768px;height:432px'
  const view = await presentation(canvas, archive, reference(42))
  draws.push((t) => {
    view.draw(t, 'Broadcast')
    ctx.drawImage(canvas, i * 384, 48, 768, 432)
  })
}
globalThis.draw = (t) => {
  ctx.fillStyle = '#122333'
  ctx.fillRect(0, 0, out.width, 48)
  ctx.fillStyle = 'white'
  ctx.font = '20px system-ui'
  ctx.fillText('Original match motor', 18, 31)
  ctx.fillText('Grounded motor and contact forecast', 786, 31)
  ctx.fillText((t / 20).toFixed(2) + ' s', 1420, 31)
  for (const draw of draws) draw(t)
  return out.toDataURL('image/jpeg', 0.92).split(',')[1]
}

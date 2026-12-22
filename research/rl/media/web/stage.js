// One page, several scenes. Node calls init(spec) once, then grab(i) per frame.
import { watermark } from './theme.js'
import { clipScene } from './clip.js'
import { ladderScene } from './ladder.js'
import { cardScene } from './card.js'
import { titleScene, endScene } from './titles.js'

const scenes = { clip: clipScene, ladder: ladderScene, card: cardScene, title: titleScene, end: endScene }
const canvas = document.getElementById('c')
let scene, spec

async function init(s) {
  spec = s
  canvas.width = s.width
  canvas.height = s.height
  // Canvas text does not wait for a font. Ask for each face before frame 0
  // so the first frames match the rest.
  await Promise.all(['700 40px "DIN Condensed"', '700 40px "DIN Alternate"', '500 40px "Avenir Next"',
    '600 40px "Avenir Next"', '700 40px "Avenir Next"', '600 40px "Avenir Next Condensed"',
    '700 40px "Avenir Next Condensed"'].map(f => document.fonts.load(f).catch(() => [])))
  if (!scenes[s.kind]) throw new Error('Unknown scene ' + s.kind)
  const ctx = canvas.getContext('2d', { alpha: false })
  scene = scenes[s.kind](ctx, s)
  return { frames: scene.frames, seconds: scene.frames / s.fps, ...scene.info }
}

function draw(i) {
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.save()
  scene.draw(Math.max(0, Math.min(scene.frames - 1, i)))
  ctx.restore()
  // Fabricated inputs are stamped on every frame of every scene.
  if (spec.sample) watermark(ctx, spec.width, spec.height)
}

// Video frames travel as high-quality JPEG (a third of the PNG encode time,
// and the H.264 output is 4:2:0 either way). Stills ask for PNG.
async function grab(i, type = 'image/png') {
  draw(i)
  const blob = await new Promise(done => canvas.toBlob(done, type, .97))
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let j = 0; j < bytes.length; j += 32768) text += String.fromCharCode.apply(null, bytes.subarray(j, j + 32768))
  return btoa(text)
}

window.__media = { init, draw, grab }

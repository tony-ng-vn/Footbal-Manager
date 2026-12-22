import * as THREE from 'three'
import { field } from '../small-match/model.ts'
import { grassColour, turfMaterial } from '../turf-material.ts'

// Playing dimensions are in metres. The larger surface includes the run-off.
export const smallPitch = {
  ...field, turfWidth:field.length + 8, turfDepth:field.width + 8,
  boxDepth:5, boxWidth:10, goalArea:1.8, goalAreaWidth:field.goalWidth + 1.7,
  spot:4, arc:2.3, circle:3, corner:.53, line:.075, lanes:10,
}
export type Pitch = { [K in keyof typeof smallPitch]: number }
export const fullPitch: Pitch = {
  length:105, width:68, goalWidth:7.32, goalHeight:2.44, turfWidth:120, turfDepth:80,
  boxDepth:16.5, boxWidth:40.32, goalArea:5.5, goalAreaWidth:18.32,
  spot:11, arc:9.15, circle:9.15, corner:1, line:.12, lanes:18,
}

// WebGL reads the red channel as paint coverage. The overhead fallback
// uses exactly the same paths over its grass-coloured background.
function paint(field: Pitch, background?: HTMLCanvasElement) {
  const { turfWidth, turfDepth, boxDepth, boxWidth, goalArea, goalAreaWidth, circle, arc, corner } = field
  const x = field.length / 2, y = field.width / 2
  const canvas = document.createElement('canvas')
  const scale = Math.min(48, 3072 / turfWidth, 2048 / turfDepth)
  canvas.width = Math.round(turfWidth * scale)
  canvas.height = Math.round(turfDepth * scale)
  const c = canvas.getContext('2d', { willReadFrequently: !background })!
  c.translate(canvas.width / 2, canvas.height / 2)
  c.scale(canvas.width / turfWidth, canvas.height / turfDepth)
  if (!background) {
    c.fillStyle = '#000'
    c.fillRect(-turfWidth / 2, -turfDepth / 2, turfWidth, turfDepth)
  } else {
    c.drawImage(background, -turfWidth / 2, -turfDepth / 2, turfWidth, turfDepth)
  }

  // Draw the two ends from the same paths. Combining them with the outline
  // keeps the goal lines a single width where the boxes meet them.
  const fieldLines = new Path2D(), end = new Path2D()
  fieldLines.rect(-x, -y, field.length, field.width)
  fieldLines.moveTo(0, -y)
  fieldLines.lineTo(0, y)
  fieldLines.moveTo(circle, 0)
  fieldLines.arc(0, 0, circle, 0, Math.PI * 2)
  end.rect(-x, -boxWidth / 2, boxDepth, boxWidth)
  end.rect(-x, -goalAreaWidth / 2, goalArea, goalAreaWidth)
  const a = Math.acos((boxDepth - field.spot) / arc)
  end.moveTo(boxDepth - x, -Math.sin(a) * arc)
  end.arc(field.spot - x, 0, arc, -a, a)
  end.moveTo(-x + corner, -y)
  end.arc(-x, -y, corner, 0, Math.PI / 2)
  end.moveTo(-x, y - corner)
  end.arc(-x, y, corner, -Math.PI / 2, 0)
  for (const side of [-1, 1]) fieldLines.addPath(end, new DOMMatrix().scale(side, 1))

  // Build a short linear ramp across the paint edge. The shader recovers
  // the specified stroke at half coverage, even when zoomed in on the arcs.
  c.save()
  c.strokeStyle = '#fff'
  for (let pass = background ? 0 : 4; pass >= 0; pass--) {
    c.globalAlpha = 1 / (pass + 1)
    c.lineWidth = field.line * (background ? 1 : 1 + (pass - 2) * .32)
    c.stroke(fieldLines)
  }
  c.restore()

  c.fillStyle = '#fff'
  c.strokeStyle = '#ffffff80'
  c.lineWidth = .05
  c.setLineDash([.26, .24])
  const spot = (u: number, radius: number) => {
    c.beginPath()
    c.arc(u, 0, radius, 0, Math.PI * 2)
    c.fill()
  }
  spot(0, Math.max(.09, field.line))
  for (const side of [-1, 1]) {
    spot(side * (x - field.spot), Math.max(.08, field.line))
    c.strokeRect(side * 2, -y - 1.55, side * 5.4, 1.15)
  }
  return canvas
}

export function turf(pitch: Pitch) {
  return paint(pitch, grassColour(pitch.turfWidth, pitch.turfDepth))
}

export function ground(field: Pitch) {
  const { turfWidth, turfDepth } = field
  const x = field.length / 2, y = field.width / 2
  const post = field.goalWidth / 2, bar = field.goalHeight
  const surface = new THREE.PlaneGeometry(turfWidth, turfDepth).rotateX(-Math.PI / 2)
  surface.computeTangents()
  const plane = new THREE.Mesh(surface, turfMaterial(paint(field), turfWidth, turfDepth, field.length / field.lanes))
  plane.receiveShadow = true

  const parts: [THREE.Matrix4, THREE.Color][] = []
  function box(u: number, h: number, v: number, w: number, height: number, d: number, color: number) {
    parts.push([new THREE.Matrix4().makeScale(w, height, d).setPosition(u, h, v), new THREE.Color(color)])
  }
  const net: number[] = [], white = 0xf7fffe
  for (const side of [-1, 1]) {
    const line = side * x, back = line + 1.25 * side, roof = line + .85 * side
    box(line, bar + .055, 0, .11, .11, field.goalWidth + .2, white)
    box(back, .035, 0, .065, .07, field.goalWidth, white)
    for (const end of [-1, 1]) {
      const z = end * (post + .05)
      box(line, bar / 2, z, .1, bar, .1, white)
      box((line + back) / 2, .035, z, 1.25, .07, .07, white)
      box((line + roof) / 2, bar, z, .85, .065, .065, white)
      box(line, .49, end * y, .04, .98, .04, white)
      box(line + side * .14, .91, end * y, .28, .17, .05, 0xffcd39)
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        net.push(line, bar * t, z, back - .4 * side * t, bar * t, z,
          line + 1.25 * side * t, 0, z, line + .85 * side * t, bar, z)
      }
    }
    for (let i = 0; i <= 20; i++) {
      const z = field.goalWidth * i / 20 - post
      net.push(line, bar, z, roof, bar, z, roof, bar, z, back, 0, z)
    }
    for (let i = 0; i <= 10; i++) {
      const u = back - .04 * side * i
      net.push(u, bar * i / 10, -post, u, bar * i / 10, post)
      if (i % 2 === 0) net.push(line + side * .085 * i, bar, -post, line + side * .085 * i, bar, post)
    }
  }
  const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length)
  parts.forEach(([matrix, color], i) => {
    frames.setMatrixAt(i, matrix)
    frames.setColorAt(i, color)
  })
  frames.castShadow = frames.receiveShadow = true
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  const nets = new THREE.LineSegments(geometry,
    new THREE.LineBasicMaterial({ color: white, transparent: true, opacity: .45, depthWrite: false }))
  return new THREE.Group().add(plane, frames, nets)
}

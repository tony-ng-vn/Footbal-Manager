import * as THREE from 'three'
import { rng } from '../random.ts'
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
const seatProfile = [[-.2, .22, .7], [.14, .2, .45], [.19, .5, .78], [.26, .52, 1.1]]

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

// One shared strip for the four inward-facing perimeter boards.
function boards(x: number, y: number) {
  const image = document.createElement('canvas')
  image.width = 2048
  image.height = 64
  const c = image.getContext('2d')!
  c.fillStyle = '#112531'
  c.fillRect(0, 0, image.width, image.height)
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(i * 512, 0)
    c.transform(1, 0, -.22, 1, 7, 0)
    if (i % 2 === 0) {
      c.fillStyle = '#a6da6a'
      for (let j = 0; j < 3; j++) c.fillRect(76 + j * 19, 14, 12, 36)
      c.fillStyle = '#adc5c6'
      c.font = '900 38px system-ui, sans-serif'
      c.fillText('MATCH LAB', 146, 46)
    } else {
      c.fillStyle = i === 1 ? '#628ee6' : '#edae31'
      for (let j = 0; j < 24; j++) {
        c.globalAlpha = .54 - Math.abs(11.5 - j) * .04
        c.fillRect(24 + j * 20, 9, 11, 46)
      }
    }
    c.restore()
  }
  const map = new THREE.CanvasTexture(image)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = THREE.RepeatWrapping
  map.repeat.x = 2
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .56), new THREE.MeshBasicMaterial({ map }), 4)
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2
    const edge = i % 2 ? x + 2.78 : y + 2.28
    const length = (i % 2 ? y + 2.28 : x + 2.78) * 2
    mesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(length, 1, 1))
      .setPosition(-Math.sin(angle) * edge, .31, -Math.cos(angle) * edge))
  }
  return mesh
}

export function ground(field: Pitch) {
  const { turfWidth, turfDepth } = field
  const x = field.length / 2, y = field.width / 2
  const post = field.goalWidth / 2, bar = field.goalHeight
  const surface = new THREE.PlaneGeometry(turfWidth, turfDepth).rotateX(-Math.PI / 2)
  surface.computeTangents()
  const plane = new THREE.Mesh(surface, turfMaterial(paint(field), turfWidth, turfDepth, field.length / field.lanes))
  plane.receiveShadow = true

  // The seats share a single static surface outside the shadow pass.
  const seatPoints: number[] = [], colors: number[] = [], indices: number[] = []
  const random = rng(359)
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

    // Recessed perimeter boards and stepped stands outside the run-off.
    for (const along of [true, false]) {
      const edge = along ? y + 2.35 : x + 2.85, span = (along ? x + 2.85 : y + 2.35) * 2
      const strip = (u: number, h: number, offset: number, w: number, height: number, d: number, color: number) => {
        const v = side * (edge + offset)
        if (along) box(u, h, v, w, height, d, color)
        else box(v, h, u, d, height, w, color)
      }
      const count = Math.round(span / 3)
      for (let i = 0; i < count; i++) {
        const mid = (i + .5) * span / count - span / 2
        strip(mid, .3, 0, span / count - .03, .6, .12, i % 2 ? 0x192831 : 0x20343a)
        strip(mid, .61, 0, span / count - .03, .055, .13, i % 3 ? 0x477678 : 0xacfe86)
      }
      for (let row = 0; row < 8; row++) {
        const height = .4 + row * .36
        strip(0, height / 2, row * .82 + .54, span + row * 1.64 + (along ? 1.64 : 0),
          height, .82, row % 2 ? 0x1d323b : 0x172831)
        const radius = span / 2 + row * .82
        for (let n = -Math.floor(radius / .53); n <= Math.floor(radius / .53); n++) {
          const u = n * .53
          const offset = row * .82 + .54
          if (Math.abs(n) % 14 <= 1) {
            strip(u, height, offset, .53, .04, .82, 0x425359)
            continue
          }
          const home = along ? u < 0 : side < 0
          const section = home ? 0x956127 : 0x324d85
          const tone = random() < .42 ? section : random() < .2 ? 0x556878 : 0x233e4d
          const seat = new THREE.Color(tone).multiplyScalar(.52 + random() * .55)
          const first = seatPoints.length / 3
          // A folded profile with a lighter lip and dark, recessed back.
          for (const [depth, rise, light] of seatProfile) {
            const v = side * (edge + offset + depth)
            for (const w of [u - .22, u + .22]) {
              seatPoints.push(along ? w : v, height + rise, along ? v : w)
              colors.push(seat.r * light, seat.g * light, seat.b * light)
            }
          }
          for (let j = first; j < first + 6; j += 2) indices.push(j, j+1, j+2, j+2, j+1, j+3)
        }
        strip(0, height + .035, row * .82 + .145, span + row * 1.64, .04, .04, 0x273c46)
      }
    }
  }
  const seating = new THREE.BufferGeometry()
  seating.setAttribute('position', new THREE.Float32BufferAttribute(seatPoints, 3))
  seating.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  seating.setIndex(indices)
  const seats = new THREE.Mesh(seating, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  const stands = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length)
  parts.forEach(([matrix, color], i) => {
    stands.setMatrixAt(i, matrix)
    stands.setColorAt(i, color)
  })
  stands.castShadow = stands.receiveShadow = true
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  const nets = new THREE.LineSegments(geometry,
    new THREE.LineBasicMaterial({ color: white, transparent: true, opacity: .45, depthWrite: false }))
  return new THREE.Group().add(plane, stands, seats, boards(x, y), nets)
}

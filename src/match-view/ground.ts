import * as THREE from 'three'
import { rng } from '../random.ts'
import { field } from '../small-match/model.ts'

const x = field.length / 2, y = field.width / 2
const seatProfile = [[-.2, .22, .7], [.14, .2, .45], [.19, .5, .78], [.26, .52, 1.1]]
const post = field.goalWidth / 2, bar = field.goalHeight
export const turfWidth = field.length + 8, turfDepth = field.width + 8

// Keep the pitch markings and surface identical in 3D and the overhead fallback.
export function turf() {
  const canvas = document.createElement('canvas')
  const scale = 48
  canvas.width = turfWidth * scale
  canvas.height = turfDepth * scale
  const c = canvas.getContext('2d')!
  c.translate(canvas.width / 2, canvas.height / 2)
  c.scale(scale, scale)
  c.fillStyle = '#132b2d'
  c.fillRect(-x - 4, -y - 4, turfWidth, turfDepth)
  c.fillStyle = '#1b6045'
  c.fillRect(-x - 2.35, -y - 1.9, field.length + 4.7, field.width + 3.8)
  for (let i = 0; i < 12; i++) {
    c.fillStyle = i % 2 ? '#338555' : '#2d774c'
    c.fillRect(-x + i * field.length / 12, -y, field.length / 12 + .02, field.width)
  }
  c.fillStyle = '#e7fcb30a'
  for (let i = 1; i < 8; i += 2) c.fillRect(-x, -y + i * field.width / 8, field.length, field.width / 8)
  const light = c.createRadialGradient(-4, -2, 0, -2, -2, x + 5)
  light.addColorStop(0, '#baff7150')
  light.addColorStop(.72, '#48cb6820')
  light.addColorStop(1, '#032f3745')
  c.fillStyle = light
  c.fillRect(-x - 2.35, -y - 1.9, field.length + 4.7, field.width + 3.8)

  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const pixels = tile.getContext('2d')!
  const noise = pixels.createImageData(256, 256), random = rng(17)
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data.fill(random() * 255, i, i + 3)
    noise.data[i + 3] = 27
  }
  pixels.putImageData(noise, 0, 0)
  c.save()
  c.resetTransform()
  c.fillStyle = c.createPattern(tile, 'repeat')!
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.restore()

  const arc = (u: number, v: number, r: number, start = 0, end = 2 * Math.PI) => {
    c.beginPath()
    c.arc(u, v, r, start, end)
    c.stroke()
  }
  c.lineWidth = .075
  c.strokeStyle = '#f2fff0d1'
  c.strokeRect(-x, -y, field.length, field.width)
  c.fillStyle = c.strokeStyle
  c.fillRect(-.0375, -y, .075, field.width)
  arc(0, 0, 3)
  arc(0, 0, .09)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.strokeRect(-x, -5, 5, 10)
    c.strokeRect(-x, -post - .85, 1.8, field.goalWidth + 1.7)
    arc(4 - x, 0, .07)
    const a = Math.acos(1 / 2.3)
    arc(4 - x, 0, 2.3, -a, a)
    arc(-x, -y, .53, 0, Math.PI / 2)
    arc(-x, y, .53, -Math.PI / 2, 0)
    c.lineWidth = .05
    c.strokeStyle = '#dcf7e796'
    c.setLineDash([.26, .24])
    c.strokeRect(2, -y - 1.55, 5.4, 1.15)
    c.restore()
  }
  return canvas
}

// One shared strip for the four inward-facing perimeter boards.
function boards() {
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

export function ground(canvas: HTMLCanvasElement) {
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(turfWidth, turfDepth).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map }))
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
  stands.castShadow = true
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  const nets = new THREE.LineSegments(geometry,
    new THREE.LineBasicMaterial({ color: white, transparent: true, opacity: .45, depthWrite: false }))
  return new THREE.Group().add(plane, stands, seats, boards(), nets)
}

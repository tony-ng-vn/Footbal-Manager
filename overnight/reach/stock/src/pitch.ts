import * as THREE from 'three'

// Paint the field and its surrounds into one surface. Coordinates are metres
// from the centre spot, with positive Z at the bottom of the canvas.
function groundMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 2048
  const c = canvas.getContext('2d')!
  c.translate(canvas.width / 2, canvas.height / 2)
  c.scale(canvas.width / 120, canvas.height / 80)
  c.fillStyle = '#162f33'
  c.fillRect(-60, -40, 120, 80)
  c.strokeStyle = '#284246'
  c.lineWidth = 0.08
  c.strokeRect(-59, -39, 118, 78)
  c.fillStyle = '#1f6547'
  c.fillRect(-56, -36, 112, 72)
  const stripe = 105 / 18
  for (let i = 0; i < 18; i++) {
    c.fillStyle = i % 2 ? '#278356' : '#23784f'
    c.fillRect(-52.5 + i * stripe, -34, stripe + 0.01, 68)
  }
  const light = c.createLinearGradient(-28, -34, 24, 34)
  light.addColorStop(0, '#bdf45911')
  light.addColorStop(1, '#04474722')
  c.fillStyle = light
  c.fillRect(-56, -36, 112, 72)

  // A small repeatable noise tile keeps the turf fine even in close views.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const pixels = tile.getContext('2d')!
  const image = pixels.createImageData(256, 256)
  let state = 863
  for (let i = 0; i < image.data.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    image.data[i] = image.data[i + 1] = image.data[i + 2] = state >>> 24
    image.data[i + 3] = 19
  }
  pixels.putImageData(image, 0, 0)
  c.save()
  c.scale(1 / 20, 1 / 10)
  c.fillStyle = c.createPattern(tile, 'repeat')!
  c.fillRect(-1120, -360, 2240, 720)
  c.restore()

  const arc = (x: number, z: number, radius: number, start: number, end: number) => {
    c.beginPath()
    c.arc(x, z, radius, start, end)
    c.stroke()
  }
  c.lineWidth = 0.16
  c.strokeStyle = '#e2f6e6'
  c.strokeRect(-52.5, -34, 105, 68)
  c.beginPath()
  c.moveTo(0, -34)
  c.lineTo(0, 34)
  c.stroke()
  arc(0, 0, 9.15, 0, Math.PI * 2)
  arc(0, 0, 0.105, 0, Math.PI * 2)
  const angle = Math.acos(5.5 / 9.15)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.strokeRect(-52.5, -20.16, 16.5, 40.32)
    c.strokeRect(-52.5, -9.16, 5.5, 18.32)
    arc(-41.5, 0, 0.105, 0, Math.PI * 2)
    arc(-41.5, 0, 9.15, -angle, angle)
    arc(-52.5, -34, 1, 0, Math.PI / 2)
    arc(-52.5, 34, 1, -Math.PI / 2, 0)
    c.fillStyle = '#0619224a'
    c.fillRect(-54.8, -3.66, 2.3, 7.65)
    c.strokeStyle = '#a4c5bc'
    c.lineWidth = 0.08
    c.setLineDash([0.48, 0.36])
    c.strokeRect(4, -38.4, 13, 3.4)
    c.restore()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function createPitch(): THREE.Group {
  const group = new THREE.Group()
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 80),
    new THREE.MeshBasicMaterial({ map: groundMap() }),
  )
  ground.rotation.x = -Math.PI / 2
  group.add(ground)

  // All opaque architecture, posts and flags share a single draw call.
  const parts: { matrix: THREE.Matrix4, color: THREE.Color }[] = []
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    parts.push({
      matrix: new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z),
      color: new THREE.Color(color),
    })
  }
  box(0, -0.16, 0, 600, 0.2, 600, '#0a191f')
  const net: number[] = []
  for (const s of [-1, 1]) {
    const goal = s * 52.5
    const back = goal + s * 2
    const roof = goal + s * 1.4
    const post = '#f4fff9'
    box(goal, 2.5, 0, 0.12, 0.12, 7.56, post)
    for (const end of [-1, 1]) {
      const z = end * 3.72
      box(goal, 1.22, z, 0.12, 2.44, 0.12, post)
      box(back, 1.24, z, 0.05, 2.5, 0.05, '#779899')
      box(goal + s, 0.04, z, 2, 0.08, 0.08, post)
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        net.push(goal, 2.5 * t, z, back - s * 0.6 * t, 2.5 * t, z)
        net.push(goal + s * 2 * t, 0, z, goal + s * 1.4 * t, 2.5, z)
      }
      box(goal, 0.8, 34 * end, 0.075, 1.6, 0.075, post)
      box(goal + 0.28, 1.42, 34 * end, 0.56, 0.36, 0.06, '#ffb02d')
    }
    for (let i = 0; i <= 30; i++) {
      const z = 7.44 * (i / 30 - 0.5)
      net.push(goal, 2.5, z, roof, 2.5, z, roof, 2.5, z, back, 0, z)
    }
    for (let i = 0; i <= 10; i++) {
      const height = 2.5 * i / 10
      const x = back - s * 0.6 * i / 10
      net.push(x, height, -3.72, x, height, 3.72)
    }

    // Dugouts and seats along the far touchline.
    box(s * 10.5, 0.85, -38, 10, 1.7, 0.2, '#28424c')
    box(s * 10.5, 1.8, -37.35, 10.3, 0.2, 1.75, '#58747b')
    for (let i = 0; i < 12; i++) {
      box(s * (6.1 + 0.8 * i), 0.48, -37.4, 0.68, 0.85, 0.66, '#34525f')
    }

    // Broken bands of perimeter boards with alternating low terrace steps.
    for (const isEnd of [false, true]) {
      const span = isEnd ? 80 : 120
      const edge = isEnd ? 60 : 40
      const strip = (along: number, out: number, y: number, length: number,
        depth: number, height: number, color: string) => {
        const across = s * (edge + out)
        if (isEnd) box(across, y, along, depth, height, length, color)
        else box(along, y, across, length, height, depth, color)
      }
      for (let i = 0; i < span / 5; i++) {
        const mid = i * 5 - span / 2 + 2.5
        strip(mid, -0.4, 0.44, 4.94, 0.24, 0.9, '#1b3f47')
        strip(mid, -0.4, 0.92, 4.94, 0.25, 0.06, i % 4 ? '#4e8a8e' : '#73c8bf')
      }
      for (let i = 0; i < 12; i++) {
        const top = 0.35 + i * 0.32
        strip(0, i + 0.5, top / 2, span + (isEnd ? 2 * i : 2 * i + 2), 1, top,
          i % 2 ? '#142e38' : '#193842')
        for (let a = -span / 2 + 10; a < span / 2; a += 20) {
          strip(a, i + 0.5, top, 1.6, 1, 0.06, '#2e454e')
        }
      }
    }
  }
  const structure = new THREE.InstancedMesh(
    new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length,
  )
  parts.forEach(({ matrix, color }, i) => {
    structure.setMatrixAt(i, matrix)
    structure.setColorAt(i, color)
  })
  const wire = new THREE.BufferGeometry()
  wire.setAttribute('position', new THREE.Float32BufferAttribute(net, 3))
  group.add(structure, new THREE.LineSegments(wire, new THREE.LineBasicMaterial({
    color: '#effff9', transparent: true, opacity: 0.34, depthWrite: false,
  })))
  return group
}

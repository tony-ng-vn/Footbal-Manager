import * as THREE from 'three'
import { createPitch } from './pitch.ts'
import { Cast } from './players.ts'
import type { Frame } from './types.ts'

interface PlayerView {
  group: THREE.Group
  update(frame: Frame): void
}

export function createView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setClearColor(0x112629)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400)
  const cast = new Cast()
  let players: PlayerView | undefined
  const sun = new THREE.DirectionalLight(0xfff5e4, 2)
  sun.position.set(-35, 60, 25)
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(1, 1.12, 40),
    new THREE.MeshBasicMaterial({color: 0xc8fa64})
  )
  marker.rotation.x = -Math.PI / 2
  scene.add(createPitch(), cast.group, sun, new THREE.HemisphereLight(0xffffff, 0xdde6eb, 1.8), marker)

  function fit(viewWidth: number, overhead: boolean) {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!height || !width) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    const aspect = width / height
    const portrait = aspect < 0.9
    const angle = overhead ? Math.PI / 2 : Math.PI * .27
    const depth = 120 * Math.cos(angle)
    camera.position.set(portrait ? depth : 0, 120 * Math.sin(angle), portrait ? 0 : depth)
    camera.up.set(portrait ? -1 : 0, 0, portrait ? 0 : -1)
    camera.lookAt(0, 0, 0)
    const x = viewWidth * (portrait ? .66 : 1)
    const y = viewWidth * (portrait ? 1 : .66) * Math.sin(angle)
    camera.right = Math.max(x, y * aspect) / 2
    camera.left = -camera.right
    camera.top = camera.right / aspect
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
  }

  function showPlayers(next?: PlayerView) {
    if (players) scene.remove(players.group)
    players = next
    if (players) scene.add(players.group)
  }

  function draw(frame: Frame, track?: string) {
    cast.update(frame, !!players)
    players?.update(frame)
    const selected = frame.players.find(p => p.id === track)
    marker.visible = !!selected
    if (selected) marker.position.set(selected.x, .06, selected.y)
    renderer.render(scene, camera)
  }

  function project(x: number, y: number) {
    const p = new THREE.Vector3(x, 2.35, y).project(camera)
    return { left: (p.x + 1) * canvas.clientWidth / 2, top: (1 - p.y) * canvas.clientHeight / 2 }
  }

  return { fit, draw, project, showPlayers }
}

import * as THREE from 'three'
import { createPitch } from './pitch.ts'
import { Trajectory } from './trajectory.ts'
import type { Shot } from './physics/shot.ts'

export type Camera = 'Sideline' | 'Overhead' | 'Follow'

export function createBallView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const viewport = new THREE.Vector2()
  renderer.setClearColor(0x112629)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400)
  const trajectory = new Trajectory()
  const sun = new THREE.DirectionalLight(0xfff5e4, 2)
  sun.position.set(-35, 60, 25)
  scene.add(createPitch(), trajectory.group, sun, new THREE.HemisphereLight(0xffffff, 0xdde6eb, 1.8))

  let shot: Shot
  let mode: Camera = 'Sideline'

  function fit(view = mode) {
    mode = view
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    const aspect = width / height
    const ratio = Math.min(devicePixelRatio, 2)
    renderer.getSize(viewport)
    if (viewport.x !== width || viewport.y !== height || renderer.getPixelRatio() !== ratio) {
      renderer.setDrawingBufferSize(width, height, ratio)
    }

    // Bound the path and its ground projection in camera space. Off-centre
    // frusta keep even a deflected ball in view without moving during playback.
    const overhead = view === 'Overhead'
    camera.up.set(0, overhead ? 0 : 1, overhead ? -1 : 0)
    if (overhead) camera.position.set(0, 150, 0)
    else camera.position.set(-55, 73, 120)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const box = new THREE.Box2(), p = new THREE.Vector3(), point = new THREE.Vector2()
    if (view === 'Follow') {
      box.set(new THREE.Vector2(-7, -4), new THREE.Vector2(7, 4))
    } else {
      for (const { position: { x, y, z } } of shot.frames) {
        for (const h of [0, z + .65]) {
          p.set(x, h, y).applyMatrix4(camera.matrixWorldInverse)
          box.expandByPoint(point.set(p.x, p.y))
        }
      }
    }
    const center = box.getCenter(new THREE.Vector2())
    const size = box.getSize(new THREE.Vector2())
    const half = view === 'Follow' ? Math.max(7, aspect * 4)
      : Math.max(24, (size.x + 3) * 1.15, Math.max(12, (size.y + 3) * 1.5) * aspect) / 2
    camera.left = center.x - half
    camera.right = center.x + half
    camera.bottom = center.y - half / aspect
    camera.top = center.y + half / aspect
    camera.updateProjectionMatrix()
  }

  function load(next: Shot) {
    shot = next
    trajectory.setPath(shot.frames, shot.bounces)
    fit()
  }

  function draw(cursor: number, prediction: boolean) {
    if (mode === 'Follow') {
      const i = Math.floor(cursor)
      const a = shot.frames[i].position, b = (shot.frames[i + 1] ?? shot.frames[i]).position
      const mix = (x: number, y: number) => THREE.MathUtils.lerp(x, y, cursor - i)
      camera.position.set(-55 + mix(a.x, b.x), 73 + mix(a.z, b.z), 120 + mix(a.y, b.y))
    }
    trajectory.draw(cursor, prediction)
    renderer.render(scene, camera)
  }

  return { renderer, fit, load, draw }
}

import { PerspectiveCamera, Vector3 } from 'three'

// The lens and location are shared across the two viewports. Only the view
// changes. The archive remains in absolute pitch coordinates in every mode.
export function cameraFor(view, side, aspect, frame, balls) {
  const sign = side === 'Left' ? -1 : 1
  const boots = view === 'boots'
  const angle = view === 'front' ? -.45 : view === 'side' ? 0 : .52
  const rise = view === 'high' ? 1.16 : boots ? .39 : .265
  const camera = new PerspectiveCamera(30,aspect,.05,300)
  const normal = new Vector3(-Math.sin(angle)*Math.cos(rise), Math.sin(rise), sign*Math.cos(angle)*Math.cos(rise))
  const target = new Vector3(frame.x + .25, boots ? .36 : .80, .08*sign)
  const distance = boots ? Math.max(3.1,4.0/aspect) : Math.max(4.85,4.9/aspect)
  camera.position.copy(target).addScaledVector(normal,distance)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  return camera
}

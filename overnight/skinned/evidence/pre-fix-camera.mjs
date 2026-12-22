import { PerspectiveCamera, Vector3 } from 'three'

// Frame both deliveries through a single lens. The target moves only in the
// image plane. Keep the exact pitch origin, ball centres and shared root.
export function cameraFor(view, side, aspect, frame, balls) {
  const sign = side === 'Left' ? -1 : 1
  const boots = view === 'boots'
  const angle = view === 'front' ? -.45 : view === 'side' ? 0 : .52
  const rise = view === 'high' ? 1.16 : boots ? .39 : .265
  const camera = new PerspectiveCamera(30,aspect,.05,300)
  const normal = new Vector3(-Math.sin(angle)*Math.cos(rise), Math.sin(rise), sign*Math.cos(angle)*Math.cos(rise))
  const target = new Vector3(frame.x + .25, boots ? .36 : .80, .08*sign)
  let distance = boots ? Math.max(3.1,4.0/aspect) : Math.max(4.85,4.9/aspect)
  if (!boots && view !== 'player') {
    const right = new Vector3(sign*Math.cos(angle),0,Math.sin(angle))
    const up = new Vector3().crossVectors(normal,right)
    const vertical = Math.tan(camera.fov*Math.PI/360)
    const horizontal = vertical*aspect*.84
    // Each object constrains an interval of valid camera offsets. Account
    // for the depth of each ball before centering the horizontal bounds.
    let left = -1.04 - .7*horizontal, far = 1.04 + .7*horizontal
    for (const p of balls) {
      const delta = p.clone().sub(target)
      const depth = delta.dot(normal)+.12
      const x = delta.dot(right), y = delta.dot(up)
      left = Math.min(left,x-.12-depth*horizontal)
      far = Math.max(far,x+.12+depth*horizontal)
      distance = Math.max(distance,depth+(Math.abs(y)+.12)/(vertical*.88))
    }
    distance = Math.max(distance,(far-left)/(2*horizontal))
    target.addScaledVector(right,(far+left)/2)
  }
  camera.position.copy(target).addScaledVector(normal,distance)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  return camera
}

// The centre and ticks use the existing virtual footprint only as a fixed
// point in the world. Neither is a force estimate or an input to a pose.
import { PerspectiveCamera, Vector3 } from 'three'
import { cameraFor } from '../stance/lens.mjs'
export const support = side=>side==='Right'?'Left':'Right'
const mirror = side=>side==='Right'?1:-1

export function guide(anchor,side) {
  const x = anchor.x+.10, z = anchor.y-.150*mirror(side)
  // z runs away from the viewer. The five longer ticks are ten cm apart.
  const bars=[{x,z,w:.405,d:.0045,type:'line'}]
  for (let i=-4;i<=4;i++) {
    const d = i%2===0 ? .046 : .022
    bars.push({x:x+i*.05,z:z+mirror(side)*d/2,w:.0045,d,type:i?'tick':'middle'})
  }
  return bars
}

export function fixed(aspect,centre,normal,width,height,fov=24) {
  const camera = new PerspectiveCamera(fov,aspect,.04,300)
  const radius = Math.max(height,width/aspect)/2/Math.tan(fov*Math.PI/360)
  const target = new Vector3(...centre)
  camera.position.copy(target).addScaledVector(new Vector3(...normal).normalize(),radius)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  return camera
}

export function lens(view,side,aspect,frame,ball,anchor,run) {
  const s = mirror(side), a = anchor.x, b = anchor.y
  if (view==='plant') return fixed(aspect,[a+.10,.137,b-.015*s],[-.08,.23,-s],.54,.48)
  if (view==='gap') return fixed(aspect,[a+.32,.166,b-.089*s],[-.8,.364,-.60*s],.52,.45)
  if (view==='flight') return cameraFor('quarter',side,aspect,frame,[ball])
  const before = run.frames[70].x, after = run.frames[110].x
  const x = a+Math.min(0,frame.x-before)+Math.max(0,frame.x-after)
  if (view==='boots') return fixed(aspect,[x+.20,.376,.018*s],[.32,.32,-s],2.36,1.77,28)
  if (view==='wide') return fixed(aspect,[a+.42,.56,.31*s],[-.42,1.19,.88*s],3.5,3.1,28)
  if (view==='body') return fixed(aspect,[x+.253,.842,.005*s],[.48,.24,-s],2.48,2.32,28)
  throw Error('Unknown camera')
}

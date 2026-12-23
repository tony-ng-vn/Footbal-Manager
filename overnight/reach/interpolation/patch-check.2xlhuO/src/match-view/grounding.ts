import * as THREE from 'three'
import { RADIUS } from '../physics/types.ts'
import { soleHeight } from '../body/boots.ts'
import { shadowMap, type football } from '../body/equipment.ts'
import { prefix, sides } from '../body/rig.ts'

// A small patch of ambient occlusion survives in roof shade. Read the final
// posed feet after matrix updates, before Three uploads instance attributes.
export function grounding(
  scene: THREE.Scene, players: THREE.Group, ball: ReturnType<typeof football>,
  sunAt: (x: number, z: number) => number,
) {
  const material = new THREE.MeshBasicMaterial({
    map:shadowMap(), transparent:true, vertexColors:true, depthWrite:false,
  })
  const a = new THREE.Vector3(), b = new THREE.Vector3(), transform = new THREE.Matrix4()
  let batch: THREE.InstancedMesh
  let tint: THREE.InstancedBufferAttribute
  function allocate(size: number) {
    if (batch) {
      scene.remove(batch)
      batch.geometry.dispose()
      batch.dispose()
    }
    const plane = new THREE.PlaneGeometry().rotateX(-Math.PI/2)
    tint = new THREE.InstancedBufferAttribute(new Float32Array(size*4),4)
    plane.setAttribute('color',tint.setUsage(THREE.DynamicDrawUsage))
    batch = new THREE.InstancedMesh(plane,material,size)
    batch.name = 'Ground contact'
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(batch)
  }

  function patch(x: number, z: number, yaw: number, width: number, depth: number, opacity: number) {
    if (opacity < .015) return
    transform.makeRotationY(yaw).scale(a.set(width,1,depth)).setPosition(x,.003,z)
    // In open shade the patch's blue tint can be as bright as the turf.
    // Darken its colour there without widening or stacking another shadow.
    const value = THREE.MathUtils.lerp(.14,1,sunAt(x,z))
    tint.setXYZW(batch.count,value,value,value,opacity)
    batch.setMatrixAt(batch.count++,transform)
  }

  // Lift white panels only when the ball occupies a few pixels. A zoom
  // cannot change the geometry, the contact pose or the recorded clearance.
  ball.material.emissiveMap = ball.material.map
  ball.material.emissive.set(0xffffff)
  return (renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera) => {
    const depth = camera.projectionMatrix.elements[15] || -a.copy(ball.position).applyMatrix4(camera.matrixWorldInverse).z
    const pixels = RADIUS*renderer.domElement.height*camera.projectionMatrix.elements[5]/Math.max(.01,depth)
    ball.material.emissiveIntensity = .75*(1-THREE.MathUtils.smoothstep(pixels,3,11))

    const size = 2*players.children.length+1
    if (!batch || batch.instanceMatrix.count < size) allocate(size)
    batch.count = 0
    for (const player of players.children) {
      if (!(player instanceof THREE.SkinnedMesh) || !player.visible) continue
      for (const side of sides) {
        const foot = player.skeleton.getBoneByName(prefix+side+'Foot')
        const toe = player.skeleton.getBoneByName(prefix+side+'ToeBase')
        if (!foot || !toe) continue
        const height = Math.max(0,soleHeight(side,foot,toe))
        a.setFromMatrixPosition(foot.matrixWorld)
        b.setFromMatrixPosition(toe.matrixWorld)
        patch((a.x+b.x)/2,(a.z+b.z)/2,Math.atan2(b.x-a.x,b.z-a.z),.23,.46,.65/(1+height*13)**2)
      }
    }
    const {x,y,z} = ball.position
    if (ball.visible) patch(x,z,0,.42,.42,.88/(1+Math.max(0,y-RADIUS)*7)**2)
    batch.instanceMatrix.needsUpdate = tint.needsUpdate = true
  }
}

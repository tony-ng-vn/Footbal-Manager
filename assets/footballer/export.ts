import { SkinnedMesh, AnimationMixer, Vector3, MeshStandardMaterial, LinearFilter } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { makeClips } from '../../src/body/animation.ts'
import { loadSimplifier, type Detail } from '../../src/body/detail.ts'
import { Wardrobe, defaultLook } from '../../src/body/footballer.ts'
import { loadMovements } from '../../src/body/movement.ts'
import { jointNames, prefix } from '../../src/body/rig.ts'

const notice = 'The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.'

export async function exportPlayer(detail: Detail) {
  const motion = await loadMovements()
  const clips = makeClips(motion)
  const wardrobe = new Wardrobe()
  wardrobe.reduce = await loadSimplifier()
  const {mesh} = wardrobe.player(defaultLook,detail)
  // glTF carries only the base PNG. Don't ask loaders to generate levels
  // past our palette-safe cutoff and blend unrelated kit and skin colours.
  if (mesh.material instanceof MeshStandardMaterial && mesh.material.map) {
    mesh.material.map.minFilter = LinearFilter
  }
  mesh.geometry.name = 'Footballer '+detail
  mesh.userData = {
    credits: notice, terms:'Do not resell the motion data directly, even in converted form.',
    strideMetres:Object.fromEntries(clips.map(c=>[c.name,motion.tracks[c.name as keyof typeof motion.tracks].stride])),
  }
  const exporter = new GLTFExporter()
  const glb = await exporter.parseAsync(mesh,{binary:true,animations:clips}) as ArrayBuffer

  // Round-trip the complete skin and all clips with the game's own loader.
  const imported = await new GLTFLoader().parseAsync(glb,'')
  let body: SkinnedMesh | undefined
  imported.scene.traverse(node=>{ if (node instanceof SkinnedMesh) body = node })
  if (!body || body.skeleton.bones.length!==jointNames.length || imported.animations.length!==clips.length) {
    throw new Error('Lost skin or animations during GLB export')
  }
  const source = new AnimationMixer(mesh), target = new AnimationMixer(imported.scene)
  const v = new Vector3(), w = new Vector3()
  let error = 0
  for (const clip of clips) {
    const restored = imported.animations.find(c=>c.name===clip.name)!
    if (Math.abs(restored.duration-clip.duration)>1e-5) throw new Error('Changed duration for '+clip.name)
    source.clipAction(clip).play()
    target.clipAction(restored).play()
    for (const t of [.03,.31,.53,.8]) {
      source.setTime(t*clip.duration)
      target.setTime(t*clip.duration)
      mesh.updateMatrixWorld()
      imported.scene.updateMatrixWorld()
      for (const name of jointNames) {
        mesh.getObjectByName(prefix+name)!.getWorldPosition(v)
        imported.scene.getObjectByName(prefix+name)!.getWorldPosition(w)
        error = Math.max(error,v.distanceTo(w))
      }
      for (let i=0;i<body.geometry.attributes.position.count;i+=13) {
        mesh.getVertexPosition(i,v)
        body.getVertexPosition(i,w)
        error = Math.max(error,v.distanceTo(w))
      }
    }
    source.stopAllAction()
    target.stopAllAction()
  }
  if (!(error<.00001)) throw new Error('GLB skin differs by '+error+' m')
  const data = await new Promise<string>((resolve,reject)=>{
    const reader = new FileReader()
    reader.onload = ()=>resolve((reader.result as string).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(new Blob([glb]))
  })
  wardrobe.dispose()
  return {data,error,triangles:body.geometry.index!.count/3}
}

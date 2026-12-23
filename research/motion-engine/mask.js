import { apply } from './pose.ts'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {prefix} from '../../src/body/rig.ts'
import {pixelsPerMetre as s, floor} from './fit.ts'
const {scene: root}=await new GLTFLoader().parseAsync(
  Uint8Array.from(atob(window.model),c=>c.charCodeAt(0)).buffer,'')
const joints={}
root.traverse(o=>{if(o.isBone)joints[o.name.slice(prefix.length)]=o})
const scene=new T.Scene()
scene.add(root)
const cam=new T.OrthographicCamera(-740/s,740/s,416.25/s,-416.25/s,1/s,5000/s)
cam.position.set(0,(floor-326)/s,2000/s)
const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
r.setSize(1480,833)
window.mask=p=>{
  apply({root,joints},p)
  r.render(scene,cam)
  return r.domElement.toDataURL().split(',')[1]
}

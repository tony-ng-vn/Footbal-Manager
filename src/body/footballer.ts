import * as THREE from 'three'
import { createSkeleton, sides } from './rig.ts'
import { Surface, slots, type Slot } from './surface.ts'
import { head, hair, type Haircut } from './head.ts'
import { jersey, shorts, arm, leg } from './kit.ts'
import { boot } from './boots.ts'
import { simplify, type Detail, type Simplifier } from './detail.ts'
import type { Levels } from './athlete-data.ts'

export const kits = {
  Navy:    { shirt:'#243859', shorts:'#edeeed', socks:'#213452', print:'#ffffff' },
  Amber:   { shirt:'#ffc218', shorts:'#14223b', socks:'#ffbd10', print:'#101e3a' },
  Cobalt:  { shirt:'#1749f5', shorts:'#f4f6ff', socks:'#1641ce', print:'#ffffff' },
  Keeper:  { shirt:'#20ce9e', shorts:'#123a39', socks:'#103d38', print:'#102b32' },
}
export type Kit = keyof typeof kits
export type Colours = typeof kits.Navy
export const skinTones = ['#ffcfaa','#eab596','#ca825a','#975b3d','#643a2b']
export type Look = { kit: Kit, skin: number, hair: Haircut, number: number, colours?: Colours }
export const defaultLook: Look = { kit:'Navy', skin:1, hair:'Sweep', number:8 }

// Vary the leather inserts and laces without a per-player mesh.
const bootTrim = ['#87c6c1','#b7c5db','#c0c4c6','#89a5cf','#e3cf94']

function palette(look: Look, roughness = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = roughness ? 32 : 256
  const ctx = canvas.getContext('2d')!
  const kit = look.colours ?? kits[look.kit]
  const colors: Record<Slot,string> = {
    ...kit, skin:skinTones[look.skin], boots:bootTrim[look.number%bootTrim.length], hair:'#46342e', detail:'#ffffff',
  }
  const size = canvas.width
  ctx.fillStyle = roughness ? '#e0e0e0' : kit.shirt
  ctx.fillRect(0,0,size,size)
  if (!roughness) {
    ctx.fillStyle = kit.print
    if (look.number > 0) {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '900 125px Arial, sans-serif'
      ctx.fillText(String(look.number),128,81,147)
    }
    // The sleeve cuffs sample just outside the back print on either side.
    ctx.fillRect(10,52,11,16)
    ctx.fillRect(235,52,11,16)
    // Split pennant on the left breast, and twin bars on the right.
    ctx.fillRect(166,163,15,2)
    ctx.fillRect(166,166,9,2)
    ctx.fillRect(70,159,22,10)
    for (let i=0;i<5;i++) ctx.fillRect(71+i*2,169+i,20-4*i,1)
    ctx.fillStyle = kit.shirt
    ctx.fillRect(70,162,22,1)
    ctx.fillRect(79,163,4,8)
  }
  slots.forEach((slot,i) => {
    ctx.fillStyle = roughness
      ? (slot==='boots'?'#919191':slot==='hair'?'#a7a7a7':slot==='skin'?'#bebebe':'#e0e0e0')
      : colors[slot]
    ctx.fillRect(i*size/8,size*.8125,size/8,size*.125)
  })
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = roughness ? THREE.NoColorSpace : THREE.SRGBColorSpace
  map.generateMipmaps = false
  // The roughness swatches are constant. Headless pose checks also have
  // no image sampler on their canvas.
  if (roughness || typeof ctx.drawImage !== 'function') {
    map.minFilter = THREE.LinearFilter
    return map
  }
  // Filter the number and trim during movement. Stop while each of the
  // eight palette swatches still has four texels across to prevent bleed.
  const levels = [canvas]
  for (let width = size/2; width >= 32; width /= 2) {
    const next = document.createElement('canvas')
    next.width = next.height = width
    next.getContext('2d')!.drawImage(levels.at(-1)!,0,0,width,width)
    levels.push(next)
  }
  map.mipmaps = levels
  map.anisotropy = 2
  return map
}

export function geometry(haircut: Haircut) {
  const g = new Surface()
  head(g)
  hair(g,haircut)
  jersey(g)
  shorts(g)
  for (const side of sides) {
    const s = side==='Left' ? 1 : -1
    arm(g,side,s)
    leg(g,side,s)
    boot(g,side,s)
  }
  return g.geometry()
}

// Own the resources at squad level. Each clone has just its own pose and mixer.
export class Wardrobe {
  private meshes = new Map<string,THREE.BufferGeometry>()
  private materials = new Map<string,{ material:THREE.MeshStandardMaterial, users:number }>()
  private worn = new WeakMap<THREE.SkinnedMesh,string>()
  private roughness = palette(defaultLook,true)

  reduce?: Simplifier
  private readonly source: typeof geometry
  private readonly levels?: Record<Haircut, Partial<Levels[Haircut]>>

  constructor(source = geometry, levels?: Levels) {
    this.source = source
    // Each wardrobe can release its source lists independently as meshes are cached.
    if (levels) this.levels = { Crop: {...levels.Crop}, Sweep: {...levels.Sweep} }
  }

  shape(hair: Haircut, detail: Detail) {
    const key = hair+detail
    if (!this.meshes.has(key)) {
      const full = this.meshes.get(hair+'close') ?? this.source(hair)
      this.meshes.set(hair+'close',full)
      if (detail!=='close') {
        const pending = this.levels?.[hair]
        const mesh = simplify(full,detail,this.reduce,pending?.[detail])
        // Body Lab can draw the full mesh while the simplifier loads.
        if (mesh===full) return full
        this.meshes.set(key,mesh)
        if (pending) delete pending[detail]
      }
    }
    return this.meshes.get(key)!
  }

  dress(player: THREE.SkinnedMesh, look: Look, detail: Detail = 'close') {
    player.geometry = this.shape(look.hair,detail)
    const key = [look.kit,look.skin,look.number,...Object.values(look.colours ?? {})].join('-')
    const previous = this.worn.get(player)
    if (key===previous) return
    if (previous) {
      const old = this.materials.get(previous)!
      if (--old.users===0) {
        old.material.map?.dispose()
        old.material.dispose()
        this.materials.delete(previous)
      }
    }
    if (!this.materials.has(key)) {
      const material = new THREE.MeshStandardMaterial({
        name:key, map:palette(look), roughnessMap:this.roughness, vertexColors:true,
      })
      this.materials.set(key,{material,users:0})
    }
    const next = this.materials.get(key)!
    this.worn.set(player,key)
    next.users++
    player.material = next.material
  }

  player(look = defaultLook, detail: Detail = 'close') {
    const { joints, skeleton } = createSkeleton()
    const mesh = new THREE.SkinnedMesh()
    mesh.name = 'Footballer'
    this.dress(mesh,look,detail)
    mesh.add(joints.Hips)
    mesh.bind(skeleton)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,.94,0),1.48)
    return { mesh, joints }
  }

  dispose() {
    for (const geometry of this.meshes.values()) geometry.dispose()
    for (const {material} of this.materials.values()) {
      material.map?.dispose()
      material.dispose()
    }
    this.roughness.dispose()
  }
}

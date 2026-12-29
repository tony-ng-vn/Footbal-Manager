import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute } from 'three'
import { jointNames } from './rig.ts'
import type { Haircut } from './head.ts'
import { slots, type Slot } from './surface.ts'
import { parseAthlete, restoreAthlete } from './athlete-data.ts'
import athleteUrl from './athlete-url.ts'
import { download } from './download.ts'

type Shape = { position: number[], normal: number[] }
type Skin = {
  shapes: { Coil: Shape, Sweep: Shape }
  indices: number[], joints: number[], weights: number[], colors: number[], panels: (Slot|'back')[]
}
export type Athlete = Library & { skin: Skin }
export type Take = { focus: number, rotations: number[] }
export type Library = { bones: string[], hz: number, clips: Record<string,Take> }

function unpack(values: number[], size: number) {
  const attribute = new Float32BufferAttribute(values.length,size)
  for (let i=0;i<values.length;i++) attribute.array[i] = values[i]/10000
  return attribute
}

export async function readAthlete(response: Response) {
  if (!response.ok || !response.body) throw new Error('Could not load footballer')
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  const {athlete,levels} = restoreAthlete(parseAthlete(new Uint8Array(await new Response(stream).arrayBuffer())))
  return {...fittedAthlete(athlete),levels}
}

export function fittedAthlete(athlete: Athlete) {
  const {skin,...library} = athlete
  const indices = library.bones.map(name=>jointNames.indexOf(name))
  if (new Set(indices).size!==jointNames.length || indices.includes(-1)) throw new Error('Unexpected player rig')
  const joints = skin.joints.map(i=>indices[i])

  function geometry(hair: Haircut) {
    const shape = hair==='Sweep' ? skin.shapes.Sweep : skin.shapes.Coil
    const position = unpack(shape.position,3)
    const uv = new Float32Array(2*position.count)
    for (const [i,panel] of skin.panels.entries()) {
      // Keep the number on the back panel and clear of the badge and cuffs.
      if (panel==='back' || panel==='shirt') {
        uv[2*i] = .5 - Math.max(-.39,Math.min(.39,position.getX(i)*1.55))
        uv[2*i+1] = panel==='back'
          ? Math.max(.44,Math.min(.99,1-81/256+(position.getY(i)-1.245)*1.8))
          : Math.max(.29,Math.min(.42,.35+(position.getY(i)-1.345)*1.3))
      } else {
        uv[2*i] = (slots.indexOf(panel)+.5)/8
        uv[2*i+1] = .125
      }
    }
    const g = new BufferGeometry()
    g.setIndex(skin.indices)
    g.setAttribute('position',position)
    g.setAttribute('normal',unpack(shape.normal,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setAttribute('color',new Float32BufferAttribute(skin.colors,3))
    g.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4))
    const weights = unpack(skin.weights,4)
    for (let i=0;i<weights.array.length;i+=4) {
      const w = weights.array
      const sum = w[i]+w[i+1]+w[i+2]+w[i+3]
      for (let j=0;j<4;j++) w[i+j] /= sum
    }
    g.setAttribute('skinWeight',weights)
    return g
  }
  return {geometry,library}
}

export function loadAthlete() {
  return download(athleteUrl, readAthlete, { optional: true })
}

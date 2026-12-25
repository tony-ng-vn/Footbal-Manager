// No Three.js or DOM dependency. The fixed-step controller reads only the boot
// samples and cadence. Rendering consumes the associated local rotations.
export const actions = ['Idle','Walk','Jog','Sprint','SideLeft','SideRight','Kick'] as const
export type Action = typeof actions[number]
export type Motion = { count: number, hz: number, stride: number }
export type Track = Motion & { duration: number, samples: Float32Array }
export type Movements = { bones: string[], width: number, tracks: Record<Action, Track> }
export type Weights = Record<Action, number>
export const footWidth = 13 // ankle, heel, forefoot, sole clearance and flat support pose
export function readMotion<T>(buffer: ArrayBuffer) {
  const data = new DataView(buffer)
  const n = data.getUint32(0,true)
  const header: T = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
  let cursor = n+4
  return { header, read() { cursor += 2; return data.getInt16(cursor-2,true) } }
}

export function parseMovements(buffer: ArrayBuffer): Movements {
  type Meta = { bones:string[], clips: Record<Action,Motion>, scale:number }
  const { header: { bones, clips, scale }, read } = readMotion<Meta>(buffer)
  const width = 3 + bones.length*4 + 2*footWidth
  const tracks = {} as Record<Action,Track>
  for (const [key, m] of Object.entries(clips)) {
    // Preserve the array-like length bounds used by Float32Array.from.
    const length = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, width*m.count))
    const samples = new Float32Array(length)
    for (let i=0; i<samples.length; i++) samples[i] = read()/scale
    tracks[key as Action] = { ...m, duration:(m.count-1)/m.hz, samples }
  }
  return { bones, width, tracks }
}

export async function loadMovements() {
  const response = await fetch('/motion/actions.bin')
  if (!response.ok) throw new Error('Could not load player movement')
  return parseMovements(await response.arrayBuffer())
}

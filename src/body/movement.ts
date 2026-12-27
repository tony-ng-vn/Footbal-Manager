// No Three.js or DOM dependency. The fixed-step controller reads only the boot
// samples and cadence. Rendering consumes the associated local rotations.
import { actionWidth, motionHeader, unpackMotion } from './motion-data.ts'
import { download } from './download.ts'
export { footWidth } from './motion-data.ts'

export const actions = ['Idle','Walk','Jog','Sprint','SideLeft','SideRight','Kick'] as const
export type Action = typeof actions[number]
export type Motion = { count: number, hz: number, stride: number }
export type Track = Motion & { duration: number, samples: Float32Array }
export type Movements = { bones: string[], width: number, tracks: Record<Action, Track> }
export type Weights = Record<Action, number>

export function readMotion<T>(buffer: ArrayBuffer) {
  const { data, header, start } = motionHeader<T>(new Uint8Array(buffer))
  let cursor = start
  return { header, read() { cursor += 2; return data.getInt16(cursor-2,true) } }
}

export function parseMovements(buffer: ArrayBuffer): Movements {
  type Meta = { bones:string[], clips: Record<Action,Motion>, scale:number }
  const { header: { bones, clips, scale }, read } = readMotion<Meta>(buffer)
  const width = actionWidth(bones)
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

class TemporaryGatewayError extends Error {}

export async function loadMotion(name: 'actions' | 'recordings', error: string) {
  const asset = import.meta.env?.MOTION_ASSETS?.[name]
  const url = '/motion/' + name + (asset?.suffix ?? '.bin')
  function read(response: Response) {
    if ((response.status === 502 || response.status === 504) && !response.headers.has('Retry-After')) {
      throw new TemporaryGatewayError(error)
    }
    if (!response.ok) throw new Error(error)
    return response.arrayBuffer()
  }
  // Gateway failures and broken transfers share one retry. Bypass a failed
  // preload and keep decoding outside the retry so invalid files are final.
  const buffer = await download(url, read).catch(cause => {
    if (!(cause instanceof TypeError || cause instanceof TemporaryGatewayError)) throw cause
    return download(url, read, { retry: true })
  })
  return asset ? unpackMotion(new Uint8Array(buffer), asset.checksum) : buffer
}

export async function loadMovements() {
  return parseMovements(await loadMotion('actions', 'Could not load player movement'))
}

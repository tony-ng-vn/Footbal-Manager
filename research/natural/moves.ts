// Recorded human movement, fitted to the match skeleton by bake.ts.
export type Clip = { name: string, start: number, count: number }
export type Moves = { hz: number, joints: string[], width: number, clips: Clip[], data: Float32Array }
export async function loadMoves(prefix = '/artifacts/natural/moves'): Promise<Moves> {
  const [meta, bin] = await Promise.all([fetch(prefix + '.json').then(r => r.json()), fetch(prefix + '.bin').then(r => r.arrayBuffer())])
  return { ...meta, data: new Float32Array(bin) }
}

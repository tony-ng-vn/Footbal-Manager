import { Quaternion, Vector3 } from 'three'
import type { Archive, Packet } from '../eleven/recording.ts'
import { substeps } from '../small-match/engine.ts'

// Keep a recorded turn as an angle, even when a fast roll goes more
// than half a revolution between two player decisions. Interpolating
// the endpoint quaternions alone could make the panels turn backwards.
export function ballOrientation(archive: Archive) {
  const axis = new Vector3(), delta = new Quaternion()
  const starts = new Map<Packet, Float32Array>()
  const next = new Quaternion()

  function rotate(q: Quaternion, a: Float32Array, i: number, fraction: number) {
    // Physics is Z-up. Swapping Y and Z reverses handedness, so a spin
    // (an axial vector) also changes sign. Turn around world axes.
    axis.set(-a[i], -a[i + 2], -a[i + 1])
    const angle = axis.length()
    if (angle) q.premultiply(delta.setFromAxisAngle(axis.multiplyScalar(1 / angle), angle * fraction))
  }

  // Advance by one packet per delivery. Keep the running quaternion at
  // full precision across packets, rounding only the saved draw samples.
  function prepareNext() {
    const packet = archive.packets[starts.size]
    if (!packet) return
    const { turns } = packet
    const saved = new Float32Array(4 * packet.count)
    starts.set(packet, saved)
    let i = 0
    for (let tick = 0; tick < packet.count; tick++) {
      next.toArray(saved, tick * 4)
      for (let step = 0; step < substeps; step++, i += 3) rotate(next, turns, i, 1)
    }
  }

  function sample(time: number, out: Quaternion) {
    const tick = Math.floor(time), packet = archive.packet(tick)
    // Callers without a delivery hook still read only through this frame's packet.
    while (!starts.has(packet)) prepareNext()
    const row = tick - packet.first, part = (time - tick) * substeps
    out.fromArray(starts.get(packet)!, row * 4)
    for (let i = 0; i < part; i++)
      rotate(out, packet.turns, 3 * (row * substeps + i), Math.min(1, part - i))
    return out.normalize()
  }
  sample.prepareNext = prepareNext
  return sample
}

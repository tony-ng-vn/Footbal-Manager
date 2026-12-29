import { lookahead } from '../eleven/playback.ts'
import { type Archive, packetArrays, type Packet } from '../eleven/recording.ts'

const ticks = 4096, bytes = 4 * 1024 * 1024
export type Opening = Packet[] | { weak: WeakRef<Packet>[] }

// Keep one opening strongly within budget. Allow at most one more budget
// of work on a weak hit: restore is synchronous and catch-up temporarily
// validates a second copy. Never reference the archive or its later packets.
export function opening(archive: Archive, tick: number): Opening | undefined {
  const through = tick + lookahead
  if (through > archive.end || through >= 2 * ticks) return
  const packets: Packet[] = []
  let size = 0
  for (const packet of archive.packets) {
    const end = packet.first + packet.count
    if (packet.final || end > 2 * ticks) return
    for (const array of packetArrays(packet)) size += array.buffer.byteLength
    if (size > 2 * bytes) return
    packets.push(packet)
    if (end > through) {
      if (end <= ticks && size <= bytes) return packets
      // A newly created list can be collected while the original packets survive.
      if (typeof WeakRef !== 'undefined') return { weak: packets.map(p => new WeakRef(p)) }
      return
    }
  }
}

export function restoreOpening(saved: Opening): Packet[] {
  if (Array.isArray(saved)) return saved
  // Resolve the entire prefix before publishing even the roster.
  const packets = saved.weak.map(ref => ref.deref())
  return packets.every(packet => packet !== undefined) ? packets : []
}

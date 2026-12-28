import { lookahead } from '../eleven/playback.ts'
import { type Archive, packetArrays, type Packet } from '../eleven/recording.ts'

// Retain only whole packets needed for the original link, never the archive,
// its decode buffer or a worker. Bound both the tick history and backing stores.
export function opening(archive: Archive, tick: number) {
  const through = tick + lookahead
  if (through > archive.end || through >= 4096) return
  const packets: Packet[] = []
  let remaining = 4 * 1024 * 1024
  for (const packet of archive.packets) {
    if (packet.final || packet.first + packet.count > 4096) return
    for (const array of packetArrays(packet)) remaining -= array.buffer.byteLength
    if (remaining < 0) return
    packets.push(packet)
    if (packet.first + packet.count > through) return packets
  }
}

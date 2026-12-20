import { record } from './recording.ts'
import type { Fixture } from './match.ts'

// The worker owns a live generator. A seek only reads the display archive.
self.onmessage = ({ data }: MessageEvent<Fixture>) => {
  try {
    for (const packet of record(data)) {
      self.postMessage(packet, { transfer: [
        packet.poses.buffer, packet.turns.buffer, packet.rows.buffer, packet.decisions.buffer, packet.ages.buffer,
      ] })
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}

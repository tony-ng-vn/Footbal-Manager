import { record } from './recording.ts'
import { learnedOptions, type LearnedFixture } from '../learned/eleven.ts'

// The worker owns a live generator. A seek only reads the display archive.
// A fixture may name learned teams. Their modules are built here, from JSON.
self.onmessage = ({ data }: MessageEvent<LearnedFixture>) => {
  try {
    for (const packet of record(data, undefined, learnedOptions(data.learned))) {
      self.postMessage(packet, { transfer: [
        packet.poses.buffer, packet.turns.buffer, packet.rows.buffer, packet.decisions.buffer, packet.ages.buffer,
      ] })
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}

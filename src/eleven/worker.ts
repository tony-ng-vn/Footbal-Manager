import { packetArrays, record } from './recording.ts'
import { packetRows, stripTicks } from './playback.ts'
import type { Fixture } from './match.ts'

self.addEventListener('messageerror', () => {
  self.postMessage({ error: 'Could not read the match setup. Reload to try again.' })
})

// The worker owns a live generator. A seek only reads the display archive.
self.onmessage = ({ data }: MessageEvent<Fixture & { viewTick?: number }>) => {
  try {
    // A later starting view could need another packet at the shorter stride.
    const { viewTick = 0, ...fixture } = data
    for (const packet of record(fixture, viewTick <= stripTicks ? packetRows : undefined)) {
      self.postMessage(packet, { transfer: packetArrays(packet).map(array => array.buffer) })
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}

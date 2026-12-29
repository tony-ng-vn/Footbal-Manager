import { packetArrays, record } from './recording.ts'
import { playbackRows } from './playback.ts'
import type { Fixture } from './match.ts'

self.addEventListener('messageerror', () => {
  self.postMessage({ error: 'Could not read the match setup. Reload to try again.' })
})

type Setup = Fixture & { viewTick?: number }

// Keep requests in order even while a match yields between packets.
let pending = Promise.resolve()
self.onmessage = ({ data }: MessageEvent<Setup>) => {
  pending = pending.then(() => simulate(data))
}

async function simulate(data: Setup) {
  const { port1, port2 } = new MessageChannel()
  try {
    const { viewTick = 0, ...fixture } = data
    // Structured cloning drops the read-only bounds needed for pursuit reuse.
    Object.freeze(fixture.pitch)
    for (const packet of record(fixture, playbackRows(fixture, viewTick))) {
      self.postMessage(packet, { transfer: packetArrays(packet).map(array => array.buffer) })
      // Give Chrome a task boundary for terminate() without throttling hidden tabs with timers.
      if (!packet.final) await new Promise<void>(resume => {
        port1.onmessage = () => resume()
        port2.postMessage(null)
      })
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  } finally {
    port1.close()
    port2.close()
  }
}

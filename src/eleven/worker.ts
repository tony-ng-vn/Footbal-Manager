// Start loading the simulation alongside the recorder in development.
// Vite would otherwise discover it one request later.
import './match.ts'
import { packetArrays, record } from './recording.ts'
import { playbackRows } from './playback.ts'
import type { Fixture } from './fixture.ts'

self.addEventListener('messageerror', () => {
  self.postMessage({ error: 'Could not read the match setup. Reload to try again.' })
})

type Setup = Fixture & { viewTick?: number }

// Only the viewer sends these controls. They must bypass the fixture queue
// so a waiting recording can resume without starting another match.
let deferred = false
let wake: (() => void) | undefined
let pending = Promise.resolve()
self.onmessage = ({ data }: MessageEvent<Setup | 'defer' | 'resume'>) => {
  if (data === 'defer' || data === 'resume') {
    deferred = data === 'defer'
    if (!deferred) {
      wake?.()
      wake = undefined
    }
    return
  }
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
        port1.onmessage = () => {
          if (deferred) wake = resume
          else resume()
        }
        port2.postMessage(null)
      })
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  } finally {
    deferred = false
    port1.close()
    port2.close()
  }
}

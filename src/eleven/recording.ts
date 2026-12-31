import { match, type Fixture } from './match.ts'
import { defaultPacketRows, encode } from './packets.ts'

export { Archive, compactDecisions, defaultPacketRows, packetArrays, traceStep, type Packet, type Picture } from './packets.ts'

// Only the writer needs the live match. The viewer can read the same packet
// layout without loading the simulator before it starts the worker.
export function record(config: Fixture, size = defaultPacketRows) {
  return encode(config, size, match)
}

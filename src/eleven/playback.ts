import { TICK_HZ } from '../types.ts'
import type { Fixture } from './match.ts'
import { compactDecisions, defaultPacketRows } from './recording.ts'

export const stripTicks = 6 * TICK_HZ
export const lookahead = 2 * TICK_HZ

// Include tick zero and the full opening strip's camera padding.
// Archive indexes every packet using this same stride.
export const packetRows = stripTicks + lookahead + 1

export function playbackRows(config: Fixture, viewTick: number) {
  if (viewTick <= stripTicks) return packetRows
  // The viewer needs padding even across halftime. Only full time waives it.
  const total = 2 * config.halfSeconds * TICK_HZ + 1
  const required = Math.min(total, viewTick + lookahead + 1)
  const ready = (rows: number) => Math.min(total, Math.ceil(required / rows) * rows)
  const deadline = ready(defaultPacketRows)
  // Keep a single delivery when possible. Otherwise stay at least as large as at kickoff.
  const minimum = required <= defaultPacketRows ? required : packetRows
  for (let rows = defaultPacketRows; rows >= minimum; rows--)
    if (compactDecisions(config, rows) && ready(rows) <= deadline) return rows
  return defaultPacketRows
}

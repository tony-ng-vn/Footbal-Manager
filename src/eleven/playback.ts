import { TICK_HZ } from '../types.ts'

export const stripTicks = 6 * TICK_HZ
export const lookahead = 2 * TICK_HZ

// Include tick zero and the full opening strip's camera padding.
// Archive indexes every packet using this same stride.
export const packetRows = stripTicks + lookahead + 1

import { examples } from '../opening_plays.ts'
import { opening } from './opening.ts'

examples(seed => opening(seed).world, 'release',
  { key: 'position', label: 'Position', step: 100 },
  { key: 'early', label: 'Early', step: 100 })

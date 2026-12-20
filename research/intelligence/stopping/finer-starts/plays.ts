import { passStart } from '../../../../src/pass-scenarios.ts'
import { examples } from '../opening_plays.ts'

examples(passStart, 'opening',
  { key: 'masked', label: 'Masked', step: 100 },
  { key: 'fine', label: 'Fine', step: 50 })

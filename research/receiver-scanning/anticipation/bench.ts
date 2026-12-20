import { learned, models as old, selected as prior } from '../frozen.ts'
import { receive } from '../players.ts'
import { benchmark } from '../time.ts'
import { candidate, models, selected } from './frozen.ts'
import { anticipate } from './receive.ts'

const result = benchmark({
  original: { make: learned, model: old[prior], selected: prior, plan: () => receive },
  revised: { make: candidate, model: models[selected], selected, plan: anticipate },
})
console.log(JSON.stringify(result, null, 2))

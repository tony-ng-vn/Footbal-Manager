import { learned, models, selected } from './frozen.ts'
import { benchmark } from './time.ts'

const result = benchmark({ original: { make: learned, model: models[selected], selected } })
console.log(JSON.stringify(result.original, null, 2))

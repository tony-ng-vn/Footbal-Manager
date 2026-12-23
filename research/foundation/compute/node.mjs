import { bench } from './bench.ts'
import { readFile } from 'node:fs/promises'
console.log(
  JSON.stringify(
    await bench(
      async (name) => new Uint8Array(await readFile('artifacts/foundation/probe/' + name)).buffer,
    ),
  ),
)

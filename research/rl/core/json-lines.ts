import { open } from 'node:fs/promises'

// Retain the resume keys, not a second copy of the entire match archive.
// Parse every line so a corrupt checkpoint cannot silently trigger more games.
export async function* readRows<T>(path: string): AsyncGenerator<T> {
  const file = await open(path, 'r')
  try {
    for await (const line of file.readLines()) if (line) yield JSON.parse(line)
  } finally {
    await file.close()
  }
}

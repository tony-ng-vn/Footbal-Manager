// Same host, same PID namespace, local POSIX filesystem. Publish a complete
// directory in one rename. POSIX never replaces a nonempty directory.
import { randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

function release(dir: string, token: string) {
  try { unlinkSync(join(dir, token)) }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
    throw error
  }
  // Another owner may already have replaced the empty directory.
  try { rmdirSync(dir) }
  catch (error) {
    if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes((error as NodeJS.ErrnoException).code!)) throw error
  }
}

export function claim(path: string) {
  const dir = path + '.running'
  mkdirSync(dirname(dir), { recursive: true })
  let owners: string[] = []
  try { owners = readdirSync(dir) }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  if (owners.length) {
    const token = owners[0]
    if (owners.length !== 1 || !/^[1-9]\d*-[0-9a-f-]{36}$/.test(token))
      throw new Error('Unexpected cache owner in ' + dir)
    try {
      process.kill(Number(token.split('-')[0]), 0)
      return
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
      // Reap only the exact abandoned token, never a replacement owner.
      release(dir, token)
    }
  }
  const token = process.pid + '-' + randomUUID()
  const staging = dir + '.' + token
  mkdirSync(staging)
  try {
    writeFileSync(join(staging, token), '')
    renameSync(staging, dir)
    return () => release(dir, token)
  } catch (error) {
    release(staging, token)
    if (!['ENOTEMPTY', 'EEXIST'].includes((error as NodeJS.ErrnoException).code!)) throw error
  }
}

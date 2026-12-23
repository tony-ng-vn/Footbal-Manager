import { inspect } from '../mocap/inspect.mjs'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
const d = 'artifacts/trial'
mkdirSync(d, { recursive: true })
if (!existsSync(d + '/tree'))
  execFileSync('curl', [
    '-fsSL',
    'https://api.github.com/repos/adventuring/mocap/git/trees/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf?recursive=1',
    '-o',
    d + '/tree',
  ])
for (const { path, sha } of JSON.parse(readFileSync(d + '/tree')).tree) {
  if (!/^CMU\/.*\/(16_(08|57|3[789]|4[0-4]|5[1-4])|1[01]_01).*bvh$/.test(path)) continue
  const file = d + '/' + path.split('/').pop()
  if (!existsSync(file))
    execFileSync('curl', [
      '-fsSL',
      '--retry',
      '2',
      'https://raw.githubusercontent.com/adventuring/mocap/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/' +
        path,
      '-o',
      file,
    ])
  const data = readFileSync(file)
  if (
    createHash('sha1')
      .update('blob ' + data.length + '\0')
      .update(data)
      .digest('hex') !== sha
  )
    throw Error(path)
  console.log(inspect([path.slice(4), createHash('sha256').update(data).digest('hex')], d, true))
}

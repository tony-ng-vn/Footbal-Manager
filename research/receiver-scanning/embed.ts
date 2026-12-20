// Generate the records using the same version of the simulator as the
// published measurements. The data slots can be verified independently.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

export function embed(id: 'records' | 'anticipation' | 'touch') {
  const json = execFileSync('bash', ['research/receiver-scanning/study-engine.sh', id], {
    cwd: new URL('../../', import.meta.url), encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  })
  const { clips } = JSON.parse(json)
  assert.ok(clips.length && !json.includes('<'))
  const file = new URL('viewer.html', import.meta.url)
  const html = readFileSync(file, 'utf8')
  const tag = '<script id="' + id + '" type="application/json">\n'
  const start = html.indexOf(tag), end = html.indexOf('\n</script>', start)
  assert.ok(start >= 0 && end > start && start === html.lastIndexOf(tag), 'Missing or duplicate data slot')
  const built = html.slice(0, start + tag.length) + json + html.slice(end)
  if (process.argv.includes('--check')) assert.ok(html === built, id + ' replay or results changed')
  else writeFileSync(file, built)
  console.log(clips.length, id, 'examples,', Buffer.byteLength(built), 'bytes')
}

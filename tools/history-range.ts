import { createHash } from 'node:crypto'

// A resumed run can reuse the ID and epoch numbers. Only send a suffix if
// the browser's accepted rows still match this read of the trainer's file.
export function historyRange(file: string, range: string, prefix?: string) {
  const match = range.match(/^(\d{1,10})-(\d{1,10})$/)
  if (!match) return null
  const from = Number(match[1]), through = Number(match[2])
  const { id, snapshots } = JSON.parse(file)
  if (!Array.isArray(snapshots) || from > through || through >= snapshots.length) return null

  const digest = createHash('sha256')
  let replace = false
  for (let i = 0; i <= through; i++) {
    if (i === from && prefix !== undefined) replace = digest.copy().digest('base64url') !== prefix
    if (snapshots[i]?.epoch !== i) return null
    digest.update(JSON.stringify(snapshots[i]))
  }
  return {
    id, from: replace ? undefined : from, revision: digest.digest('base64url'),
    snapshots: snapshots.slice(replace ? 0 : from, through + 1),
  }
}

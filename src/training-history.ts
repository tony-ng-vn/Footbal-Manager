type Checkpoint = { epoch: number }

// Both trainers publish steps before live. Ask only through the advertised
// epoch, even when another checkpoint lands between the two reads.
export async function readHistory<T extends Checkpoint>(
  url: string, live: { id: string, epoch: number }, previous: T[],
): Promise<T[] | null> {
  const from = previous.length
  if (!Number.isSafeInteger(live.epoch) || live.epoch < from || !live.id) return null
  const response = await fetch(url, {
    cache: 'no-store', signal: AbortSignal.timeout(5000),
    headers: { 'X-Training-Epochs': from + '-' + live.epoch },
  })
  if (!response.ok) throw new Error('History unavailable')
  const data = await response.json()
  if (data?.id !== live.id || !Array.isArray(data.snapshots)) return null

  // Static hosts and older monitors ignore the header and send a full file.
  if (data.from !== undefined && data.from !== from) return null
  const start = data.from ?? 0
  const count = live.epoch + 1 - start
  const rows: T[] = data.snapshots
  if (rows.length < count) return null
  for (let i = 0; i < count; i++) {
    if (rows[i]?.epoch !== start + i) return null
  }
  const next = rows.length === count ? rows : rows.slice(0, count)
  return start === 0 ? next : previous.concat(next)
}

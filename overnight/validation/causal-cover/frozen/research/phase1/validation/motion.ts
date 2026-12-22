import type { Point } from '../../../src/small-match/model.ts'

// Aligned by track identity for the entire passage. Missing positions stay missing.
export type Sample = {
  time: number, period: number, live: boolean, ball: Point | null, players: (Point | null)[]
}

export const development = [2201, 2202, 2203, 2204, 2205, 83167]
export const seconds = 60
export const gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)
export const onPitch = (p: Point) => Math.abs(p.x) <= 52.5 && Math.abs(p.y) <= 34

export function centred(x: number | string, y: number | string): Point | null {
  if (x === '' || y === '' || !Number.isFinite(+x) || !Number.isFinite(+y)) return null
  return { x: +x * 105 - 52.5, y: +y * 68 - 34 }
}

export function clear(f: Sample, j: number) {
  const p = f.players[j]
  return !!p && !!f.ball && gap(p, f.ball) > 5 &&
    !f.players.some((q, k) => q && k !== j && gap(p, q) < 3)
}

// Two adjacent chords of h seconds, not body yaw or instantaneous turning speed.
export const inBand = (speed: number) => speed >= 3 - 1e-10 && speed < 5 - 1e-10

export function measure(a: Sample, b: Sample, c: Sample, j: number, h: number, band: 'both' | 'incoming' = 'both') {
  if (a.period !== b.period || b.period !== c.period ||
      Math.abs(b.time - a.time - h) > 1e-7 || Math.abs(c.time - b.time - h) > 1e-7 ||
      !a.live || !b.live || !c.live || !a.ball || !b.ball || !c.ball ||
      !onPitch(a.ball) || !onPitch(b.ball) || !onPitch(c.ball) ||
      gap(a.ball, b.ball) <= h || gap(b.ball, c.ball) <= h) return null
  const p = a.players[j], q = b.players[j], r = c.players[j]
  if (!p || !q || !r) return null
  const first = gap(p, q) / h, second = gap(q, r) / h
  if (!inBand(first) || (band === 'both' && !inBand(second))) return null
  return { angle: course(p, q, r), first, second, isolated: clear(a, j) && clear(b, j) && clear(c, j) }
}

export function course(p: Point, q: Point, r: Point) {
  const ux = q.x - p.x, uy = q.y - p.y, vx = r.x - q.x, vy = r.y - q.y
  return Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * 180 / Math.PI
}

// Mask the entire passage on the 5 Hz common clock, including points between chords.
// A new identity taking over the same role cannot bridge a gap.
export function supported(a: Sample[], b: Sample[], i: number, radius = 5) {
  return [a, b].every(rows => {
    const mid = rows[i]
    for (let k = i - radius; k <= i + radius; k++) {
      const f = rows[k]
      if (!f?.live || !f.ball || !onPitch(f.ball) || f.period !== mid.period ||
          Math.abs(f.time - mid.time - (k - i) / 5) > 1e-7 ||
          f.players.length !== mid.players.length ||
          f.players.some((p, j) => !!p !== !!mid.players[j])) return false
    }
    return true
  })
}

// Offline sensitivity analysis only. A centred mean uses a future sample.
export function smooth(rows: Sample[]): Sample[] {
  const mean = (a: Point | null, b: Point | null, c: Point | null) => a && b && c &&
    ({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 })
  return rows.map((b, i) => {
    const a = rows[i - 1], c = rows[i + 1]
    if (!a || !c || !supported(rows, rows, i, 1)) return { ...b, live: false, ball: null }
    return { ...b, ball: mean(a.ball, b.ball, c.ball),
      players: b.players.map((p, j) => mean(a.players[j], p, c.players[j])) }
  })
}

export function count(frames: Sample[], stride = 1, hz = 1,
    record?: (key: number, turn: boolean) => void, allow?: (i: number) => boolean) {
  let all = 0, allTurns = 0, isolated = 0, turns = 0
  for (let i = hz; i < frames.length - hz; i += hz) {
    if (allow && !allow(i)) continue
    for (let j = 0; j < frames[i].players.length; j++) {
      const x = measure(frames[i - stride], frames[i], frames[i + stride], j, stride / hz)
      if (!x) continue
      all++
      if (x.angle >= 60) allTurns++
      if (!x.isolated) continue
      record?.(i * frames[i].players.length + j, x.angle >= 60)
      isolated++
      if (x.angle >= 60) turns++
    }
  }
  return { all, allTurns, isolated, turns }
}

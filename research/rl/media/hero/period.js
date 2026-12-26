// Like the live viewer, give each half its own camera and animation tracks.
// The shared tick closes one strip with the old pose and opens the next with kickoff.
export function periods(replay) {
  const { frames, meta, seed } = replay
  const cut = frames.findIndex(f => f.halfEnd)
  if (cut <= 0) return [{ first: 0, ...replay }]
  const local = (list, second) => list?.filter(e => {
    const delta = e.time * meta.hz - cut
    return (Math.abs(delta) < 1e-9 ? e.kind === 'restart' : delta > 0) === second
  }).map(e => ({ ...e, time: second ? e.time - cut / meta.hz : e.time }))
  return [false, true].map(second => ({
    first: second ? cut : 0, seed, meta,
    frames: second ? frames.slice(cut).map((f, tick) => ({ ...f, tick }))
      : [...frames.slice(0, cut), { ...frames[cut].halfEnd, tick: cut }],
    events: local(replay.events, second), frameHits: local(replay.frameHits, second),
  }))
}

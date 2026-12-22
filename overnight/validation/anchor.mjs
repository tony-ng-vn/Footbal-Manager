const { capture, reference } = await import(process.cwd() + '/research/phase1/validation/passage.ts')
const { measure, gap } = await import(process.cwd() + '/research/phase1/validation/motion.ts')
const { frames, events, tracks, ages, outfield } = capture(reference(83167), 12)
const actor = 'home-2', j = outfield.findIndex(p => p.id === actor)
const snapshots = [180,184,192,198,200,208,220].map(tick => {
  const f = frames[tick], i = f.players.findIndex(p => p.id === actor), p = f.players[i], intent = f.intents[i]
  return { tick, action:intent.action, age: ages[tick]?.get(actor) ?? null, target:intent.target, speed:p.speed, ball:gap(p, f.ball) }
})
console.log(JSON.stringify({actor, ...measure(tracks[180],tracks[200],tracks[220],j,1),snapshots, events:events.map(e=>[e.time, e.kind, e.player, e.action])},null,1))

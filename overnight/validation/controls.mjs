const { development } = await import(process.cwd() + '/research/phase1/validation/motion.ts')
const { capture, reference } = await import(process.cwd() + '/research/phase1/validation/passage.ts')
const { cover, timeline } = await import(process.cwd() + '/research/phase1/validation/danger.ts')
const data = development.flatMap(seed => {
 const {frames,events}=capture(reference(seed))
 return timeline(events,frames.length-1).losses.map(loss=>({seed, actual:cover(frames,loss), late:cover(frames,loss,10), still:cover(frames,loss,Infinity)}))
})
console.log(JSON.stringify(data, null, 2))

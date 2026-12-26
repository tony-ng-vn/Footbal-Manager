// One page and one active playback loop. Keep training code out of the match.
const query = new URLSearchParams(location.search)
const mode = query.has('experiment') || query.has('layout') ? 'drill' : 'match'
for (const slot of document.querySelectorAll<HTMLTemplateElement>('template[data-mode]')) {
  if (slot.dataset.mode === mode) slot.replaceWith(slot.content)
  else slot.remove()
}

// Start the motion transfer alongside the viewer code. Use the actual pitch
// and scene options so the 2D map skips the download and 3D reuses the context.
function preloadMotion() {
  const canvas = document.querySelector<HTMLCanvasElement>('#pitch')!
  try {
    if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) return
  } catch {
    return // Let mount report context errors.
  }
  const motion = document.createElement('link')
  motion.rel = 'preload'
  motion.as = 'fetch'
  motion.crossOrigin = 'anonymous'
  motion.href = '/motion/actions.bin'
  document.head.append(motion)
}

if (mode === 'drill') await import('./main.ts')
else {
  preloadMotion()
  const { mount } = await import('./match-view/view.ts')
  await mount()
}

export {}

// One page and one active playback loop. Keep training code out of the match.
const query = new URLSearchParams(location.search)
const mode = query.has('experiment') || query.has('layout') ? 'drill' : 'match'
for (const slot of document.querySelectorAll<HTMLTemplateElement>('template[data-mode]')) {
  if (slot.dataset.mode === mode) slot.replaceWith(slot.content)
  else slot.remove()
}

// The first WebGL call fixes the pitch's attributes. Keep the drill's default
// alpha and the match's opaque canvas, and skip motion for the 2D map.
function preloadMotion() {
  const canvas = document.querySelector<HTMLCanvasElement>('#pitch')!
  try {
    if (!canvas.getContext('webgl2', { antialias: true, alpha: mode === 'drill' })) return
  } catch {
    return // Let the viewer report context errors.
  }
  const motion = document.createElement('link')
  motion.rel = 'preload'
  motion.as = 'fetch'
  motion.crossOrigin = 'anonymous'
  motion.href = '/motion/actions' + (import.meta.env.MOTION_SUFFIX ?? '.bin')
  document.head.append(motion)
}

preloadMotion()
if (mode === 'drill') await import('./main.ts')
else {
  const { mount } = await import('./match-view/view.ts')
  await mount()
}

export {}

// One page and one active playback loop. Keep training code out of the match.
const query = new URLSearchParams(location.search)
const mode = query.has('experiment') || query.has('layout') ? 'drill' : 'match'
for (const slot of document.querySelectorAll<HTMLTemplateElement>('template[data-mode]')) {
  if (slot.dataset.mode === mode) slot.replaceWith(slot.content)
  else slot.remove()
}

// The first WebGL call fixes the pitch's attributes. Keep the drill's default
// alpha and the match's opaque canvas.
function hasWebGL() {
  const canvas = document.querySelector<HTMLCanvasElement>('#pitch')!
  try {
    return !!canvas.getContext('webgl2', { antialias: true, alpha: mode === 'drill' })
  } catch {
    return false
  }
}

const webgl = hasWebGL()
if (webgl) {
  const motion = document.createElement('link')
  motion.rel = 'preload'
  motion.as = 'fetch'
  motion.crossOrigin = 'anonymous'
  motion.href = '/motion/actions' + (import.meta.env.MOTION_SUFFIX ?? '.bin')
  document.head.append(motion)
}

try {
  if (mode === 'drill') {
    let ready = webgl
    const loadDrill = async () => {
      // A failed context request can be transient. Probe again after loading
      // just the styles so the alert needs neither renderer nor simulation.
      if (!ready) {
        await import('./style.css')
        ready = hasWebGL()
      }
      if (ready) return import('./main.ts')
    }
    // Vite also reports exceptions during module evaluation. Retry only
    // known import and CSS transfer errors, before starting any setup.
    const drill = await loadDrill().catch((error: unknown) => {
      if (error instanceof TypeError && /dynamically imported module|Importing a module script failed/.test(error.message)) return loadDrill()
      if (error instanceof Error && error.message.startsWith('Unable to preload CSS for ')) return loadDrill()
      throw error
    })
    if (drill) await drill.mount()
    else document.getElementById('error')!.hidden = false
  } else {
    // Keep navigation available while the renderer loads and if it fails.
    const scenario = document.querySelector<HTMLSelectElement>('#scenario')!
    scenario.onchange = () => location.assign('/' + scenario.value)
    window.addEventListener('pageshow', () => { scenario.value = '' })

    // Both renderers re-export the controls so Vite can preload the chosen
    // renderer and playback together, alongside any motion download.
    const loadView = async () => webgl ? import('./match-view/scene.ts') : import('./match-view/map.ts')
    // Retry the import and its stylesheet once, before mounting any controls.
    const { mount, scene } = await loadView().catch(loadView)
    await mount(scene)
  }
} catch {
  const error = document.getElementById('error')!
  // Drill startup may already have explained a WebGL or player motion failure.
  if (error.hidden) {
    // Keep the reload message legible on the dark page even if drill CSS failed.
    if (mode === 'drill') document.documentElement.style.colorScheme = 'dark'
    error.textContent = `Unable to load this ${mode}. Reload to try again.`
    error.hidden = false
  }
}

export {}

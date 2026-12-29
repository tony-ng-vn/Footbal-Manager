import { Color, type WebGLRenderer } from 'three'

// Three rebuilds the renderer's background before this listener runs.
export function redrawOnRestore(renderer: WebGLRenderer, redraw: () => void) {
  const color = renderer.getClearColor(new Color())
  const alpha = renderer.getClearAlpha()
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    renderer.setClearColor(color, alpha)
    redraw()
  })
}

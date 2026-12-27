import type { Plugin } from 'vite'

// A stylesheet can fail before the parser reaches the body. Capture only
// errors from the original build links, never a retry or a dynamic import.
const stylesheet = '<link rel="stylesheet"'
const styleRecovery = `{
  const initial = new AbortController()
  document.head.addEventListener('error', ({ target: link }) => {
    if (!link.matches('link[rel=stylesheet][data-retry]')) return
    const retry = link.cloneNode()
    retry.removeAttribute('data-retry')
    // A paused renderer may already be asleep at the unstyled canvas size.
    retry.addEventListener('load', () => window.dispatchEvent(new Event('resize')), { once: true })
    link.replaceWith(retry)
  }, { capture: true, signal: initial.signal })
  document.addEventListener('DOMContentLoaded', () => initial.abort(), { once: true })
}`

// Run before the deferred module, even if its download has already failed.
// Only the script element reports a failed fetch of its module graph. An
// exception during evaluation goes to window and must never restart the app.
const recovery = `document.head.querySelector('script[type=module][src]').addEventListener('error', function () {
  const retry = document.createElement('script')
  retry.type = 'module'
  retry.crossOrigin = this.crossOrigin
  retry.integrity = this.integrity
  retry.nonce = this.nonce
  retry.src = this.src
  retry.addEventListener('error', () => {
    const message = document.createElement('p')
    message.role = 'alert'
    message.textContent = 'Unable to load this page. Reload to try again.'
    const reload = document.createElement('button')
    reload.textContent = 'Reload'
    reload.addEventListener('click', () => location.reload())
    const dialog = document.createElement('dialog')
    dialog.append(message, reload)
    document.body.replaceChildren(dialog)
    dialog.show()
  }, { once: true })
  this.replaceWith(retry)
}, { once: true })`

export const entryRecovery: Plugin = {
  name: 'entry-recovery',
  apply: 'build',
  transformIndexHtml(html) {
    if (!html.includes('<script type="module"')) return
    const entry = { tag: 'script', injectTo: 'body' as const, children: recovery }
    if (!html.includes(stylesheet)) return [entry]
    return {
      html: html.replaceAll(stylesheet, stylesheet + ' data-retry'),
      tags: [{ tag: 'script', injectTo: 'head-prepend', children: styleRecovery }, entry],
    }
  },
}

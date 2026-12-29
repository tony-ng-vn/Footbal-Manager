import type { Plugin } from 'vite'

// A stylesheet can fail before the parser reaches the body. Capture only
// errors from the original links, never a retry or a dynamic import.
const stylesheet = '<link rel="stylesheet"'
// Vite can send a transform error before its overlay appears. Check only
// the failed link's latest response, and leave unknown statuses to Vite.
const devStyleGuard = `
    const status = performance.getEntriesByName(link.href, 'resource')
      .findLast(r => r.initiatorType === 'link')?.responseStatus
    if (status == null || status >= 400) return`
const styleRecovery = (guard = '') => `{
  const initial = new AbortController()
  document.head.addEventListener('error', ({ target: link }) => {
    if (!link.matches('link[rel=stylesheet][data-retry]')) return${guard}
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
const buildEntry = "document.head.querySelector('script[type=module][src]')"
const recovery = (entry: string, guard = '') => `${entry}.addEventListener('error', function () {${guard}
  const retry = document.createElement('script')
  retry.type = 'module'
  retry.crossOrigin = this.crossOrigin
  retry.integrity = this.integrity
  retry.nonce = this.nonce
  retry.src = this.src
  retry.addEventListener('error', () => {${guard}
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

// An entry can itself import the Vite client. Arm recovery only after the
// client's own script succeeds. Transform errors return 500 before the
// error overlay arrives over the socket, including on a second attempt.
const devRecovery = `document.head.querySelector('script[src$="/@vite/client"]')?.addEventListener('load', () => {
  const entry = document.body.querySelector('script[type=module][src*="/src/"]')
  if (!entry || !('responseStatus' in PerformanceResourceTiming.prototype)) return
  const devError = () => document.querySelector('vite-error-overlay') ||
    performance.getEntriesByType('resource').some(r => r.initiatorType === 'script' && r.responseStatus >= 400)
  ${recovery('entry', '\n    if (devError()) return')}
}, { once: true })`

export const entryRecovery: Plugin = {
  name: 'entry-recovery',
  transformIndexHtml(html, { server }) {
    if (server) {
      if (!html.includes(`<script type="module" src="${server.config.base}src/`)) return
      const headers = server.config.server.headers ?? {}
      if (!server.config.html?.cspNonce && Object.keys(headers).some(k => k.toLowerCase() === 'content-security-policy')) return
    } else if (!html.includes('<script type="module"')) return
    const entry = { tag: 'script', injectTo: 'body' as const, children: server ? devRecovery : recovery(buildEntry) }
    if (!html.includes(stylesheet)) return [entry]
    const style = styleRecovery(server ? devStyleGuard : '')
    return {
      html: html.replaceAll(stylesheet, stylesheet + ' data-retry'),
      tags: [{ tag: 'script', injectTo: 'head-prepend', children: style }, entry],
    }
  },
}

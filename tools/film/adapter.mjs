import { available, infer, readIntent, readQuestion } from './intent.mjs'

function localRequest(req) {
  const { localPort, remoteAddress } = req.socket
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddress)) return false
  const { host, origin } = req.headers
  if (!['127.0.0.1', 'localhost', '[::1]'].some((name) => host === name + ':' + localPort)) return false
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return false
  return origin === 'http://' + host || (origin === undefined && req.method === 'GET')
}

async function questionFrom(req) {
  const parts = []
  let bytes = 0
  if (Number(req.headers['content-length']) > 1600) return null
  for await (const piece of req) {
    bytes += piece.length
    if (bytes > 1600) return null
    parts.push(piece)
  }
  try {
    const body = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts))
    return readQuestion(JSON.parse(body))
  } catch {
    return null
  }
}

// Mounted on the film room's own loopback server. Never starts a listener.
// The browser still owns the scene, revision and one reversible action.
export function createStaffMiddleware({ ask = infer, connected = available } = {}) {
  let busy = false
  return async function staff(req, res, next) {
    if (!req.url?.startsWith('/__staff/')) return next ? next() : false
    function send(code, object) {
      if (!res.destroyed && !res.writableEnded) {
        res.writeHead(code, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
        })
        res.end(JSON.stringify(object))
      }
      return true
    }
    const error = (code, message) => send(code, { error: message })
    if (!localRequest(req)) return error(403, 'Use the local film room.')
    const controller = new AbortController()
    const cancel = () => controller.abort()
    req.once('aborted', cancel)
    res.once('close', cancel)
    try {
      if (req.url === '/__staff/status' && req.method === 'GET') {
        return send(200, { available: Boolean(await connected(controller.signal)) })
      }
      if (req.url !== '/__staff/intent' || req.method !== 'POST') return error(404, 'No staff action here.')
      if (req.headers['x-film-staff'] !== 'opted-in') return error(403, 'Choose Ask Codex first.')
      if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? ''))
        return error(415, 'Send one question.')
      const question = await questionFrom(req)
      if (!question) return error(400, 'Use one short question without pasted data or links.')
      if (busy) return error(429, 'One question is already pending.')
      controller.signal.throwIfAborted()
      busy = true
      try {
        const request = readIntent(await ask(question, controller.signal))
        controller.signal.throwIfAborted()
        if (!request) return error(422, 'No valid replay action. Use the controls or rephrase.')
        return send(200, request)
      } finally {
        busy = false
      }
    } catch {
      return error(503, 'Codex could not finish. The recording is unchanged. Try the offline controls.')
    } finally {
      req.off('aborted', cancel)
      res.off('close', cancel)
    }
  }
}

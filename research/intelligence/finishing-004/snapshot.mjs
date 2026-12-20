// Optional for offline replication while another session changes the shared
// simulator. Read the selected revision without writing files or switching Git state.
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = new URL('../../../', import.meta.url)
const revision = process.env.FINISHING_REV ?? 'bc7beb2fc53098e61c88e6c79121f3aac3354773'
if (!/^[0-9a-f]{40}$/.test(revision)) throw Error('Expected a full Git commit ID')
registerHooks({
  load(url, context, next) {
    const path = url.startsWith(root.href) ? url.slice(root.href.length) : ''
    if (!/^(src|research\/small-match)\/[\w./-]+\.ts$/.test(path)) return next(url, context)
    const source = execFileSync('git', ['--no-optional-locks', 'cat-file', 'blob', revision + ':' + path],
      { cwd: fileURLToPath(root), encoding: 'utf8' })
    return { format: 'module-typescript', source, shortCircuit: true }
  }
})

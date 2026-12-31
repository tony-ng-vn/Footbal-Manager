// Both callers load this synchronously, including on a fast test-pass lookup.
const { lstatSync, readFileSync, realpathSync } = require('node:fs')
const { dirname, join, resolve } = require('node:path')

// Only use the given checkout. An archive can live inside another repository.
exports.gitCacheDirectory = function (root, name) {
  if (!process.getuid || process.env.GIT_DIR || process.env.GIT_WORK_TREE || process.env.GIT_COMMON_DIR) return
  const uid = process.getuid()
  const owned = stat => stat.uid === uid && !(stat.mode & 0o022)
  function directory(path, stat = lstatSync(path)) {
    return stat.isDirectory() && owned(stat) && realpathSync.native(path) === path
  }
  function pointer(file) {
    const stat = lstatSync(file)
    if (!stat.isFile() || !owned(stat) || stat.size > 4096) throw Error('Invalid Git pointer')
    return readFileSync(file, 'utf8').trimEnd()
  }
  try {
    const here = join(root, '.git')
    let common = here
    if (lstatSync(here).isFile()) {
      const marker = pointer(here)
      if (!marker.startsWith('gitdir: ')) return
      const admin = resolve(root, marker.slice(8))
      if (!directory(admin) || !directory(dirname(admin)) || !lstatSync(join(admin, 'HEAD')).isFile()) return
      common = resolve(admin, pointer(join(admin, 'commondir')))
      if (dirname(admin) !== join(common, 'worktrees') || resolve(admin, pointer(join(admin, 'gitdir'))) !== here) return
    }
    if (!directory(common) || !lstatSync(join(common, 'HEAD')).isFile() || !lstatSync(join(common, 'objects')).isDirectory()) return
    const cache = join(common, name)
    const stat = lstatSync(cache, { throwIfNoEntry: false })
    if (!stat || directory(cache, stat)) return cache
  } catch { /* Missing or unfamiliar metadata disables sharing. */ }
}

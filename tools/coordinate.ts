// The coordination ref contains data only. Never check it out or evaluate message text.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type Snapshot = { sha: string, heads: Map<string, string>, files: Map<string, unknown> }
type Order = { to: string[], issued: string, review: string, depends: string[], replaces: string[], text: string }
type Report = { at: string, branch: string, head: string, status: string, text: string }
const ref = 'refs/heads/coordination'
const orderPath = /^orders\/([a-z0-9-]+)\.json$/
const reportPath = /^reports\/([a-z0-9-]+)\/([a-z0-9-]+)\/(\d{4})\.json$/
const utc = (s: string) => typeof s === 'string' && s.endsWith('Z') && Number.isFinite(Date.parse(s))
const names = (a: unknown) => Array.isArray(a) && a.every(v => typeof v === 'string' && /^[a-z0-9-]+$/.test(v))
  && new Set(a).size === a.length

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}

function parse(files: Snapshot['files'], adding?: string) {
  const orders = new Map<string, Order>()
  const replies = new Map<string, { count: number, last: Report, ignoredAfterDone: string[] }>()
  const retired = new Map<string, string>()
  for (const [path, value] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const id = orderPath.exec(path)?.[1]
    const o = value as Order
    check(o && typeof o.text === 'string' && o.text.trim() && o.text.length <= 4096, 'Invalid text in ' + path)
    if (id) {
      check(names(o.to) && o.to.length && names(o.depends) && names(o.replaces) && utc(o.issued) && utc(o.review)
        && Date.parse(o.review) > Date.parse(o.issued), 'Invalid recipients or dates in ' + path)
      orders.set(id, o)
    } else {
      const match = reportPath.exec(path)
      check(match, 'Unexpected path ' + path)
      const [, target, role, number] = match
      check(orders.get(target)?.to.includes(role), 'Unknown order or recipient in ' + path)
      const key = target + '/' + role
      const history = replies.get(key)
      const r = value as Report
      const allowed = history ? ['progress', 'blocked', 'done'] : ['ack']
      const count = (history?.count ?? 0) + 1
      check(+number === count && allowed.includes(r.status), 'Invalid report sequence in ' + path)
      check(utc(r.at) && typeof r.branch === 'string' && r.branch && /^[a-f0-9]{7,40}$/.test(r.head), 'Invalid report in ' + path)
      // An external writer can try to reopen a completed order. Preserve
      // that record and its number without changing the dependency or
      // preventing other agents from reading and replying.
      const ignoredAfterDone = history?.ignoredAfterDone ?? []
      if (history?.last.status === 'done' && r.status !== 'done') {
        check(path !== adding, 'Invalid report sequence in ' + path + '. Use a new order to reopen work.')
        ignoredAfterDone.push(path)
        history.count = count
      } else replies.set(key, { count, last: r, ignoredAfterDone })
    }
  }
  for (const [id, o] of orders) {
    for (const prior of [...o.depends, ...o.replaces]) {
      check(orders.has(prior) && prior !== id && !(o.depends.includes(prior) && o.replaces.includes(prior)),
        'Unknown or conflicting reference for ' + id)
    }
    for (const prior of o.replaces) {
      check(!retired.has(prior) && [...o.to].sort().join() === [...orders.get(prior)!.to].sort().join(),
        'Replacement must match one active audience')
      retired.set(prior, id)
    }
  }
  return { orders, replies, retired }
}

export function board(cwd: string, clock = Date.now) {
  const git = (args: string[], input = '', env = process.env) => execFileSync('git', args, {
    cwd, env, input, stdio: 'pipe', encoding: 'utf8', timeout: 30_000,
  }).trimEnd()

  function read(): Snapshot {
    const heads = new Map(git(['ls-remote', '--heads', 'origin']).split('\n').map(line => {
      const [oid, name] = line.split('\t')
      return [name?.slice('refs/heads/'.length), oid]
    }))
    const sha = heads.get('coordination')
    check(sha && /^[a-f0-9]{40}$/.test(sha), 'Missing remote coordination branch')
    git(['fetch', '--no-tags', '--no-write-fetch-head', '--no-recurse-submodules', '--no-auto-maintenance', '--refmap=', 'origin', sha])
    const files = new Map<string, unknown>()
    for (const line of git(['ls-tree', '-rl', sha]).split('\n').filter(Boolean)) {
      const [, blob, size, path] = /^100644 blob ([a-f0-9]+)\s+(\d+)\t(.+)$/.exec(line) ?? []
      check(blob && +size <= 16384, 'Unsupported inbox object')
      if (path === 'README.md') continue
      check(orderPath.test(path) || reportPath.test(path), 'Unexpected inbox path')
      files.set(path, JSON.parse(git(['cat-file', 'blob', blob])))
    }
    return { sha, heads, files }
  }

  function view(s: Snapshot, role?: string, since?: string, now = clock()) {
    const { orders, replies, retired } = parse(s.files)
    let changed: string[] | undefined
    if (since) {
      check(/^[a-f0-9]{40}$/.test(since), 'Use a full previous coordination SHA')
      git(['merge-base', '--is-ancestor', since, s.sha])
      changed = git(['diff', '--name-only', '--no-renames', '--no-ext-diff', since, s.sha]).split('\n')
    }
    const done = (id: string) => !retired.has(id) && orders.get(id)!.to.every(r => replies.get(id + '/' + r)?.last.status === 'done')
    return [...orders].flatMap(([id, o]) => o.to.filter(r => !role || r === role).map(r => {
      const key = id + '/' + r
      const history = replies.get(key)
      const last = history?.last
      const replacedBy = retired.get(id)
      const active = !replacedBy && last?.status !== 'done'
      return {
        id, role: r, status: last?.status ?? 'unacknowledged', replacedBy,
        changed: !changed || changed.some(p => p === 'orders/' + id + '.json' || p.startsWith('reports/' + key + '/')
          || (replacedBy && p === 'orders/' + replacedBy + '.json')
          || o.depends.some(dep => p.startsWith('reports/' + dep + '/') || p === 'orders/' + retired.get(dep) + '.json')),
        late: active && !last && now - Date.parse(o.issued) >= 3600000,
        expired: active && now >= Date.parse(o.review), waiting: o.depends.filter(dep => !done(dep)),
        moved: !!last && !s.heads.get(last.branch)?.startsWith(last.head), reports: history?.count ?? 0,
        ignoredAfterDone: history?.ignoredAfterDone ?? [],
        review: o.review, request: o.text, last,
      }
    }))
  }

  function add(s: Snapshot, path: string, value: unknown): Snapshot {
    check(orderPath.test(path) || reportPath.test(path), 'Invalid inbox path')
    const data = JSON.stringify(value, null, 2) + '\n'
    check(Buffer.byteLength(data) <= 16384, 'Record too large')
    const dir = mkdtempSync(join(tmpdir(), 'match-inbox-'))
    const index = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') }
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        check(!s.files.has(path), 'File already exists, reread the order before replying')
        const next = new Map(s.files).set(path, value)
        const { retired, orders } = parse(next, path)
        const target = reportPath.exec(path)?.[1]
        check(!target || !retired.has(target), 'Order was replaced')
        const order = orders.get(target ?? orderPath.exec(path)![1])!
        check(Date.parse(order.review) > clock(), 'Order has expired, request a refreshed assignment')
        if (!target) check(!order.depends.some(dep => retired.has(dep)), 'Dependency was replaced')
        if (target && (value as Report).status === 'done') {
          check(!view(s).find(row => row.id === target)?.waiting.length, 'Unfinished dependency')
        }
        git(['read-tree', s.sha], '', index)
        const blob = git(['hash-object', '-w', '--stdin'], data)
        git(['update-index', '--add', '--cacheinfo', '100644,' + blob + ',' + path], '', index)
        const tree = git(['write-tree'], '', index)
        const commit = git(['commit-tree', tree, '-p', s.sha, '-m', 'docs: record ' + path])
        try {
          git(['push', '--no-follow-tags', '--recurse-submodules=no', 'origin', commit + ':' + ref])
        } catch (error) {
          const fresh = read()
          if (fresh.sha === s.sha) throw error
          git(['merge-base', '--is-ancestor', s.sha, fresh.sha])
          if (fresh.files.has(path) && git(['rev-parse', fresh.sha + ':' + path]) === blob) return fresh
          s = fresh
          continue
        }
        const fresh = read()
        check(git(['rev-parse', fresh.sha + ':' + path]) === blob, 'Readback failed, inspect the branch before retrying')
        return fresh
      }
      throw new Error('Concurrent writes, reread before retrying')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  return { read, view, add, git }
}

if (import.meta.main) {
  const [command, role, id, status] = process.argv.slice(2)
  const inbox = board(process.cwd())
  const s = inbox.read()
  if (command === 'check') {
    console.log(JSON.stringify({ sha: s.sha, orders: inbox.view(s, role === 'all' ? undefined : role, id) }, null, 2))
  } else if (command === 'publish' && role) {
    const fresh = inbox.add(s, 'orders/' + role + '.json', JSON.parse(readFileSync(0, 'utf8')))
    console.log(fresh.sha)
  } else if (command === 'report' && role && id && status) {
    const row = inbox.view(s, role).find(r => r.id === id)
    check(row && !row.replacedBy && !row.expired, 'Check the active order and recipient first')
    const number = String(row.reports + 1).padStart(4, '0')
    const fresh = inbox.add(s, 'reports/' + id + '/' + role + '/' + number + '.json', {
      status, at: new Date().toISOString(), branch: inbox.git(['rev-parse', '--abbrev-ref', 'HEAD']),
      head: inbox.git(['rev-parse', 'HEAD']), text: readFileSync(0, 'utf8').trim(),
    })
    console.log(fresh.sha)
  } else {
    throw new Error('Use check [role|all] [previousSHA], publish ID < order.json or report ROLE ID STATUS < note.txt')
  }
}

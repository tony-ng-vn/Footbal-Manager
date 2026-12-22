set -eu
html="$O/Two-foot lab.html"
tmp=$(mktemp -d "$O/check.XXXXXXXX")
trap 'rm -f "$tmp/output with spaces.html"; rmdir "$tmp"' EXIT
node "$L/pack.mjs" "$F/traces.json.gz" "$tmp/output with spaces.html"
cmp "$html" "$tmp/output with spaces.html"
node --single-threaded --input-type=module - "$html" "$F" "$O" <<'JS'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
const [html,dir,out] = process.argv.slice(2)
const source = readFileSync(html,'utf8')
const dom = source.split('<script id="trace"')[0]
const get = id => source.split('id="'+id+'" type="')[1].split('">')[1].split('</script>')[0]
const ids = [...dom.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(ids).size,ids.length)
assert.doesNotMatch(dom,/(?:src|href)="(?!data:)|@import|url\s*\(/i)
assert.equal(source.split('<script type="module">').length,2)
const code=source.split('<script type="module">')[1].split('</script>')[0]
assert.doesNotMatch(code,/\/Users\/|traces\.json\.gz|\/motion\/actions\.bin/)
const r=spawnSync('node',['--single-threaded','--input-type=module','--check'],{input:code})
assert.equal(r.status,0,String(r.stderr))
assert.deepEqual(Buffer.from(get('trace'),'base64'),readFileSync(join(dir,'traces.json.gz')))
assert.deepEqual(Buffer.from(get('motion'),'base64'),readFileSync('public/motion/actions.bin'))
const readings=JSON.parse(get('readings'))
assert.deepEqual(readings.audit,JSON.parse(readFileSync(join(out,'skin.json'))))
console.log({ ids:ids.length,exactTraceAndMotion:true,inlineMetrics:true,moduleSyntax:true,reproduced:true })
JS

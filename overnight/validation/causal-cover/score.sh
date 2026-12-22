#!/bin/bash
# Internal payload run only under the shared slot.
set -euC
C=$(cd "$(dirname "$0")" && pwd -P)
K="$C/scorer/research/phase1/validation/causal-cover"
cd "$1"
out="$2"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
test -d "$out"
{
  date -u
  node -v
  git rev-parse HEAD
  git status --porcelain -- src
} >"$out/source.log"
node "$K/cover.ts" development > "$out/development.json"
status=0
node "$K/cover.ts" compare "$C/verified/development.json" "$out/development.json" > "$out/compare.json" || status=$?
if [ -s "$out/compare.json" ]; then
  node -e 'const r=JSON.parse(require("node:fs").readFileSync(process.argv[1]))
const c=r.phases[1]
console.log(JSON.stringify({safety:r.safety, originalPassed:r.diagnostic.passed,
  matched:c.matched, unmatchedBefore:c.unmatchedBefore.length, unmatchedAfter:c.unmatchedAfter.length,
  required:c.required, incomplete:c.noPair, next:r.next},null,2))' "$out/compare.json"
else
  echo 'No comparison available. Check the candidate interface and evidence.' >&2
  exit 2
fi
exit "$status"

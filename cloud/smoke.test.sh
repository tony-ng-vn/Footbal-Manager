#!/usr/bin/env bash
# Check dispatch without importing research packages or starting graphics tools.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d "${TMPDIR:-/tmp}/football-smoke.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
trap 'echo "Smoke CLI check failed at line $LINENO" >&2' ERR
cp smoke.sh "$work/"
cat > "$work/env.sh" <<'SH'
[[ $1 == --research ]] || exit 77
node() { return 78; }
SH
cat > "$work/timeout" <<'SH'
#!/bin/sh
echo "$3 $6"
if [ "$6" = --research ]; then exit "${RESEARCH_STATUS:-0}"; fi
SH
chmod +x "$work/timeout"
export PATH="$work:$PATH"

smoke_status() {
  local code=0
  "$work/smoke.sh" "$@" >/dev/null 2>&1 || code=$?
  echo "$code"
}

RESEARCH_STATUS=124 "$work/smoke.sh" --help | grep -q -- '--help'
test "$(smoke_status --reseach)" = 2
test "$(smoke_status --research extra)" = 2
test "$(smoke_status --research)" = 78
test "$(smoke_status --run)" = 77
test "$("$work/smoke.sh")" = $'90 --research\n30 --run'
test "$(RESEARCH_STATUS=124 smoke_status)" = 124

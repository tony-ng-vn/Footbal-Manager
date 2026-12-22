set -euo pipefail
target="$O/$1"
mkdir -p "$target"
if test -n "${2:-}"; then python3 -B "$O/append.py" "$2"; fi
node --single-threaded "$M/generate.mjs" "$target"
node --single-threaded "$M/self-check.mjs" "$target" > "$target/self-check.json"
cat "$target/self-check.json"

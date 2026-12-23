#!/bin/bash
# Invoke inside the shared guard, from the root of the patched checkout.
set -euo pipefail
: "${M:?evidence directory}" "${T:?relative source directory}"
name="${1:-principal}"
if [ "$name" = verify ]; then
  (cd "$M" && /usr/bin/shasum -a 256 --check --status SHA256SUMS)
  python3 -B "$M/freeze.py" check
  python3 -B "$M/validate.py" plans base negative pressure
  python3 -B "$M/final-check.py"
  exit 0
fi
scratch="$(mktemp -d "$M/recheck.XXXXXX")"
echo "Replay directory $scratch"
case "$name" in
  principal) set -- focus ;;
  stock) unset MESH_RECEIPT; name=principal; set -- focus ;;
  refined) set -- focus 4 0 fine-ball ;;
  plans|base|negative|pressure) set -- "$name" ;;
  direct) set -- focus pose "$M/principal.json" 0.5206289291381836 ;;
  direct-earlier) set -- focus pose "$M/principal.json" 0.5205 ;;
  base-native) set -- base pose "$M/base.json" 0.092529296875 ;;
  *) rmdir "$scratch"; exit 2 ;;
esac
node --single-threaded "$T/run.mjs" "$scratch/$name.json" "$@"
python3 -B "$T/proof.py" "$scratch/$name.json" > "$scratch/$name-proof.json"
for file in "$name.json" "$name-proof.json"; do
  cmp "$scratch/$file" "$M/$file"
  python3 -B - "$scratch/$file" <<'PY'
import hashlib, sys
from pathlib import Path
p=Path(sys.argv[1])
print('Matched bytes',p.name,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
PY
done
rm "$scratch/$name.json" "$scratch/$name-proof.json"
rmdir "$scratch"

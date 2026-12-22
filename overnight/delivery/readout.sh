#!/bin/bash
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd)
R=artifacts/delivery/checked-v2/research/phase1/delivery
function evaluate_tapes {
  node --single-threaded --v8-pool-size=1 "$R/report.mjs" "$@"
}
(cd "$D"; shasum -a 256 -c pre-repair/first-27.sha256 > preserved.log)
python3 "$D/freeze-v2.py" check
python3 "$R/recount.py" --manifest "$D/confirmation.json" "$D"/final-[0-3] > "$D/recount.json"
evaluate_tapes "$D"/final-[0-3] > "$D/confirmation-result.json"
evaluate_tapes "$D"/final-[1-3] > "$D/strict-result.json"
python3 "$D/tabulate.py" "$D/confirmation-result.json" > "$D/table.txt"
python3 "$D/tabulate.py" "$D/strict-result.json" > "$D/strict-table.txt"

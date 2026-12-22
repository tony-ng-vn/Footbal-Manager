set -euC
export LOCK_HASH=$(cat "$A/lock.digest")
test -n "$LOCK_HASH"
case "$1" in
  0|1|2|3|4|5) kind=measure; set -- "$kind" "$1" ;;
  repeat) kind=repeat ;;
  *) exit 40 ;;
esac
python3 - <<'PY'
import json,os
from pathlib import Path
a=Path(os.environ['A'])
used=sum(json.loads(x)['cpu'] for x in (a/'cpu.jsonl').read_text().splitlines())
assert 149-used >= 8 + (8 if len(list((a/'data').glob('measure-*.gz'))) == 48 else 18)
PY
node "$K/panel.mjs" "$@"

"""Seal the Node URL shim before the first fresh match prefix."""
from freeze import check, sha, root
import time, json
check()
assert not (root/'results/panel-approach.json').exists()
info=dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),frozen=sha(root/'freeze.json'),
          preload=sha(root/'observe-loader.mjs'),failure=sha(root/'checks/grade-approach.txt'),
          reason='Resolve two late tap imports of the already cached observer. No new source or policy.',
          completed=['focal','short'])
with (root/'loader.json').open('x') as f:
    json.dump(info,f,indent=2)
    f.write('\n')
print(info)

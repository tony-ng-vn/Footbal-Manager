from pathlib import Path
from hashlib import sha256
import json
d = Path(__file__).parent
frozen = {k:h for h,k in (line.split('  ') for line in (d/'frozen.sha256').read_text().splitlines())}
current = {}
moved = []
for k,h in frozen.items():
    content=Path(k).read_bytes()
    current[k] = sha256(content).hexdigest()
    if k.endswith('/app.js'):
        assert content.endswith(b'}\n')
        content+=b'\n'
    elif k.endswith('/index.template.html'):
        assert content.count(b'__CODE__\n\n</script>') == 1
        content=content.replace(b'__CODE__\n\n</script>',b'__CODE__\n</script>')
    assert sha256(content).hexdigest() == h
    if current[k]!=h: moved.append(k)
assert len(moved)==2
print('Recovered all 13 frozen file hashes after undoing a single newline move in memory.')
print('Only whitespace changed in', *moved)
out=''.join(h+'  '+k+'\n' for k,h in current.items())
p=d/'delivery.sha256'
if p.exists(): assert p.read_text()==out
else: p.write_text(out)

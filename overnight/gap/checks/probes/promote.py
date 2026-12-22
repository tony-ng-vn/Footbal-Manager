"""Keep the final build at the requested path without replacing user files."""
import json, os, hashlib
from pathlib import Path
g=Path(os.environ['G'])
folder=g/'standalone'
page=folder/'Where is the boot.html'
report=json.loads((folder/'evidence.json').read_text())
assert hashlib.sha256(page.read_bytes()).hexdigest()==report['html']['sha256']
for mode in ('gait','stock','noEvents'):
    assert (g/'checks'/(mode+'.png')).read_bytes()==(folder/'checks'/(mode+'.png')).read_bytes()
proof=(g/'checks/isolate.txt').read_text()
body=proof[proof.index('{\n  "time"'):proof.index('\n}\n')+3]
assert json.loads(body)['unchanged']
for name,data in [(page.name,page.read_bytes()),('evidence.json',(folder/'evidence.json').read_bytes()),
                  ('isolation.json',body.encode('ascii'))]:
    with (g/name).open('xb') as f:
        f.write(data)
# Test only checked-state defaults with the preview facility. The delivered file has no script.
for name,html in [
    ('empty',page.read_text().replace('id="stride" checked','id="stride"').replace('id="empty"','id="empty" checked')),
    ('details',page.read_text().replace('<details>','<details open>'))]:
    (g/(name+'.html')).write_text(html)
print('Copied the exact HTML, source geometry measurements and isolated cue results.')

"""Retain the exact hardware-test identities. Verify the credit-only packaging delta."""
from pathlib import Path
from hashlib import sha256
from datetime import datetime,timezone
import json,os,sys
root=Path(os.environ['S'])
work=Path(os.environ['W'])
frozen=json.loads((root/'freeze.json').read_text())
old=root/'Inspect the pass.html'
new=root/'credited.html' if sys.argv[1:]==['--add'] else old
credit=b'''The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
Direct resale of motion data, including conversions, is prohibited.

'''
prefix=b'<details><summary>Credits</summary><pre>'
def sha(data):return sha256(data).hexdigest()
def remove(data):
    assert data.count(credit)==data.count(prefix+credit)==1
    return data.replace(credit,b'')
def body(data):
    a,b=data.split(b'<script type="module">')
    code,tail=b.split(b'</script>')
    css=a.split(b'<style>')[1].split(b'</style>')[0]
    return dict(module=sha(code),style=sha(css))
data=new.read_bytes()
tested=remove(data)
assert sha(tested)==frozen['artifacts'][old.name]
assert body(data)==body(tested)
assert sha(remove((work/'index.html').read_bytes()))==frozen['source'][str(work/'index.html')]
for path,ref in (frozen['inherited']|frozen['source']).items():
    if path!=str(work/'index.html'):assert sha(Path(path).read_bytes())==ref,path
for path,ref in frozen['artifacts'].items():
    if path!=old.name:assert sha((root/path).read_bytes())==ref,path
receipt=dict(tested=sha(tested),final=sha(data),creditedTemplate=sha((work/'index.html').read_bytes()),
    bytes=len(data),creditBytes=len(credit),outsideCreditIdentical=True,**body(data))
save=root/'packaging.json'
if new!=old:
    assert tested==old.read_bytes()
    with save.open('x') as f:json.dump(dict(utc=datetime.now(timezone.utc).isoformat(),**receipt),f,indent=2)
    new.replace(old)
record=json.loads(save.read_text())
record.pop('utc')
assert record==receipt
print(json.dumps(receipt))

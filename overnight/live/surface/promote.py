"""Switch our own pilot page only after reproducing the exact CPU evidence."""
from pathlib import Path
from hashlib import sha256
import json, gzip, os, difflib
root=Path(os.environ['S'])
e=root/'evidence'
work=Path(os.environ['W'])
p=e/'pilot'
html=root/'Inspect the pass.html'
candidate=root/'candidate.html'
digest=lambda path:sha256(path.read_bytes()).hexdigest()
old,new=[json.loads(gzip.decompress((e/f'proof{i}.json.gz').read_bytes())) for i in (1,2)]
assert old['results']==new['results'] and len(new['results'])==21
assert old['page']==digest(html)=='059fd3ddacc42c8d7bf387fe8ab92ccea0c1810143aff2d2ddbb86c3bca015a2'
assert new['page']==digest(candidate)
a,b=[json.loads(gzip.decompress((e/f'expected{i}.json.gz').read_bytes())) for i in (1,2)]
assert a['rows']==b['rows'] and b['page']==new['page']
assert {f.name for f in p.iterdir()}=={'app.mjs','hardware-check.mjs','style.css','index.html','text.mjs'}
with (e/'pilot-to-final.diff').open('x') as out:
    for f in sorted(p.iterdir()):
        target=work/f.name
        out.writelines(difflib.unified_diff(f.read_text().splitlines(True),target.read_text().splitlines(True),
            fromfile='a/'+str(target),tofile='b/'+str(target)))
assert (e/'pilot-to-final.diff').stat().st_size>0
print('Identical source and module traces',len(old['results']),'settings,',len(a['rows']),'pose controls.')
print('Old',old['page'],'new',new['page'])
candidate.replace(html)
for f in sorted(p.iterdir()):f.unlink()
p.rmdir()

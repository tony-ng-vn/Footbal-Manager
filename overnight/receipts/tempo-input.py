"""Confirm all 60 existing event files against the same public commit as the audit, plus the match manifest."""
from pathlib import Path
import json,sys,urllib.request,hashlib
d=Path(__file__).resolve().parent
orig=d.parents[1]/'Football-audit-fa0d8af'
r=Path('/tmp/fmreview/real')
sha='4b73468fc5b0f1950f9f66fada70ad3a4f9327cb'
assert sha in (orig/'sourcecheck.txt').read_text()
games=json.loads((orig/'reference-matches.json').read_text())
assert len(games)==60
accepted={str(x[0]) for x in games}
assert len(accepted)==60 and accepted==set((r/'ids.txt').read_text().splitlines())
assert accepted==set(p.stem for p in (r/'ev').glob('*.json'))
with urllib.request.urlopen('https://api.github.com/repos/statsbomb/open-data/git/trees/'+sha+'?recursive=1',timeout=12) as inp:
    raw=inp.read(8_000_000)
info=json.loads(raw)
assert not info['truncated'] and info['sha']==sha
blobs={x['path']:x for x in info['tree'] if x['type']=='blob'}
def verify(p,path):
    data=p.read_bytes()
    for q in (data,data.replace(b'\r\n',b'\n')):
        digest=hashlib.sha1(b'blob '+str(len(q)).encode('ascii')+b'\0'+q).hexdigest()
        if blobs[path]['sha']==digest:
            return dict(path=path,blob=digest,sha256=hashlib.sha256(data).hexdigest(),normalized=data!=q)
    raise ValueError(str(p))
checks={i:verify(r/'ev'/(i+'.json'),'data/events/'+i+'.json') for i in sorted(accepted)}
meta=verify(r/'pl1516.json','data/matches/2/27.json')
assert accepted.issubset({str(x['match_id']) for x in json.loads((r/'pl1516.json').read_text()) if x['competition']['competition_id']==2 and x['season']['season_name']=='2015/2016'})
print('verified',len(checks),'games plus metadata',sum(x['normalized'] for x in checks.values()),'with newline normalization')
out=dict(tree=sha,checks=checks,metadata=meta)
with (d/'tempo-input.json').open('x') as dest: json.dump(out,dest,indent=2)

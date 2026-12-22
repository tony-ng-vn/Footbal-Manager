"""Final ledger, reproducibility, documentation and selected witness checks."""
from check import M, D, get, classify, geometry
from exact import verify
import json, os, hashlib, datetime, re
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows={r['case']:r for r in get('validation')['cases']}
assert len(rows)==6
assert rows['negative']['proof']=='pair-clear' and rows['negative']['ballOutcome']=='miss'
assert rows['plans']['proof']==rows['pressure']['proof']=='unresolved'
assert rows['principal']['proof']==rows['refined']['proof']==rows['base']['proof']=='crossing'
assert rows['base']['nativeCheck']['result']=='no positive witness'
assert [rows[n]['pairsExamined'] for n in ['principal','refined','plans','base','negative','pressure']]==[81543,204204,103257,97251,39963,134211]
for name in ['plans','base','pressure']:
    r=get(name)
    d=get(name+'-diagnostic')
    risk=r['strict']['risk']
    assert d['ids']==risk['ids'] and d['hash']==r['hash']
    assert d['audit']['maxError']==0 and d['audit']['newTicks']==0
    assert d['samples'][0][:2]==[risk['k'],risk['lower']]
    assert d['until']<=r['conditional']['end']['at']
    assert not any(p[-1] for p in d['samples'][:-1])
    if d.get('first'):
        h=d['first']
        assert [h['k'],h['f'],True]==d['samples'][-1]
        assert risk['from']<=h['time']<=d['until']
        assert h['time']==(h['k']+h['f'])/120
        verify(h['hit'])
for doc in ['HANDOFF.md','AUDIT.md','CHECKS.md','protocol.md','tests-plan.md','endpoint-plan.md','diagnostic-plan.md','base-diagnostic-note.md','feedback.json']:
    s=(M/doc).read_text(encoding='ascii')
    for target in re.findall(r'\]\(([^)]+)\)',s):
        if not target.startswith('https://'):
            assert (M/target).is_file() or target=='SHA256SUMS',(doc,target)
f=get('freeze')
for name,digest in f['files'].items():assert sha(name)==digest
for name,digest in f['fixed'].items():assert sha(M/name)==digest
for name,entry in get('patch-proof')['patches'].items():
    h=sha(M/name)
    assert h==entry['sha256'] and h in (M/'HANDOFF.md').read_text()
assert len(get('feedback'))>=18
v=[json.loads(line) for line in (M/'cpu.jsonl').read_text().splitlines()]
assert len({row['job'] for row in v})==len(v)
assert max(row.get('wall',0) for row in v)<29
assert not any(M.glob('recheck.*')) and not any(M.glob('*.tmp'))
assert not [p for p in M.rglob('*') if p.is_symlink()]
matches=[n for n in (M/'checks').glob('*.txt') if 'Matched bytes principal-proof.json' in n.read_text()]
assert len(matches)==1
print('Feedback rounds',len(get('feedback')),'passages',len(rows)-1,'including one related changed-plan comparison.')
print('Prior guarded charge',round(sum(r['charge'] for r in v),4),'max metered job',max(r.get('wall',0) for r in v))
print('Source, frozen inputs, patch routes, digests, replay, complete clock, exact witnesses, notes and local links passed.')

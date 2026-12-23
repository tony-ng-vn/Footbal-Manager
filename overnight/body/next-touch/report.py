from pathlib import Path
import json,sys,hashlib
from dataclasses import asdict
root=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/next_touch')
from experiment import fixtures, report
frozen=json.loads((root/'frozen.json').read_text())
assert all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==d for p,d in frozen['source'].items())
for name in sys.argv[1:]:
    if name=='final' and not (root/'final.json').exists():
        chunks=[json.loads((root/f'final-{i:02d}.json').read_text()) for i in (0,8,16,24)]
        assert all(c['group']==name and c['response']==frozen['selected'] for c in chunks)
        rows=[r for c in chunks for r in c['rows']]
        assert [r['case'] for r in rows]==[asdict(c)|dict(target=c.target) for c in fixtures('final')]
        (root/'final.json').write_text(json.dumps(report('final',frozen['selected'],rows),separators=(',',':'),allow_nan=False)+'\n')
    data=json.loads((root/(name+'.json')).read_text())
    if name in frozen['inputs']:
        assert [asdict(c) for c in fixtures(name)]==frozen['inputs'][name]
    print(name,'both',data['both_supported'])
    for a,s in data['summary'].items():
        print(a,s)
        if 'score' in data['rows'][0][a]:
            print('vs passive',data['paired'][a]['passive'])
    print("unique added falls", [r['case']['seed'] for r in data['rows'] if r['passive']['fall_ms']==None and any(r[a]['fall_ms']!=None for a in ('primary','contrary'))])

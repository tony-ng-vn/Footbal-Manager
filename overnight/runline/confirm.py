"""Reconcile raw hashes, identical gameplay, display files and the locked study."""
from pathlib import Path
import hashlib, json, csv, collections
d=Path(__file__).resolve().parent
read=lambda f:json.loads((d/f).read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
raw=lambda p:hashlib.sha256(p.read_bytes().rstrip()).hexdigest()
frozen={}
for line in (d/'frozen.sha256').read_text().splitlines():
    digest,name=line.split(maxsplit=1)
    p=Path(name)
    assert sha(p)==digest
    frozen[p.name]=digest
assert (d/'original.json').read_bytes()==(d/'default.json').read_bytes()
for o in read('default.json'):
    a=read('archive-'+str(o['seed'])+'.json')
    assert o['eventsSHA']==a['prefix'] and o['events']==a['count']
anchors=[]
for arm in ['clock','boot','both','step','restore']:
    for p,base in zip(read('anchors-'+arm+'.json'),read('anchors-restore.json')):
        name=str(p['start']['seed'])+'-'+p['stock']['who']
        assert base['prefix']==p['prefix']
        control=d/(name+'-stock.json')
        assert p['baseline']==raw(control)
        q=d/(name+'-'+arm+'.json')
        if q.exists():assert raw(q)==p['variant']
        if p['option']['changed']==0:
            if q.exists():
                ver=read(q)
                extra=[(f['tick'],f.pop('option')) for f in ver['frames'] if 'option' in f]
                assert read(control)==ver
                anchors.append(dict(name=name,arm=arm,difference=extra))
            else:assert p['baseline']==p['variant']
clips=read('clips/index.json')
assert len(clips)==14
for meta in clips:
    item=read('clips/'+meta['file'])
    for arm in meta['arms']:
        film=item['films'][arm]
        assert len(film['frames'])==89 and all(len(f)==len(item['columns']) for f in film['frames'])
        assert film['events'][0]['decisionTick']==meta['tick']
with (d/'plays.csv').open() as f: rows=list(csv.DictReader(f))
assert len(rows)==488 and len({(r['seed'],r['index'],r['arm']) for r in rows})==488
overlaps={}
for panel,low,high in [('development',9886000,9886200),('selection',9886200,9886500),('validation',9886500,9886800)]:
    altered=[r for r in rows if low<=int(r['seed'])<high and int(r['changed'])]
    overlaps[panel]=dict(activated=len(altered),calls=sum(int(r['changed']) for r in altered),
        concurrent=sum(int(r['closeAtChange']) for r in altered),
        concurrentKeys=[r['seed']+'-'+r['index'] for r in altered if int(r['closeAtChange'])])
assert len(read('active.json'))==16
print(json.dumps(dict(frozen=frozen,originalAndDefault=sha(d/'default.json'),declinesOnly=anchors,
                     clips=len(clips),rows=len(rows),overlap=overlaps),indent=1))

from pathlib import Path
import datetime,gzip,hashlib,io,json,subprocess,tarfile,sys,math
out=Path(__file__).resolve().parent
lab=Path('research/phase1/body/brace')
sys.path.insert(0,str(lab))
from paired import outcome, LANES
from diagnostic import verify
from assess import within, WIDTHS, summarize
from audit_records import check_replay
from log import read,sha
def git(*args):
    return subprocess.check_output(['git',*args])
def gz(p):
    return json.loads(gzip.decompress(p.read_bytes()))
def audit():
    frozen=read('frozen.json')
    patch=read('patch-check.json')
    assert git('rev-parse','HEAD').decode().strip()==frozen['base']
    assert sha(out/'brace.patch')==patch['sha256']
    assert sha(out/'frozen.json')=='164c93a93b0329dcc4d9ee442f9809fc30a45e422dfe277857ee5cf0a927eb13'
    assert all(sha(Path(k))==v for k,v in frozen['source'].items())
    assert all(sha(out/k)==v for k,v in frozen['development'].items())
    assert sha(out/'PROTOCOL.md')==frozen['protocol']
    assert sha(lab/'settling.py')==read('extra-freeze.json')['source']
    tmp=out/(out/'clean-location.txt').read_text().strip()
    copies=None
    if tmp.is_dir() and tmp!=out:
        assert all(sha(Path(f))==sha(tmp/f) for f in patch['paths'])
        assert all(sha(out/name)==sha(tmp/name) for name in ['final.json','final.diagnostic.json'])
        plant=gz(out/'plant.json.gz')['trials']
        copies=0
        for i,trial in enumerate(gz(tmp/'extract.json.gz')['trials']):
            assert trial['case']==plant[i]['case']
            for name, arm in trial['arms'].items():
                assert arm==plant[i]['arms'][name]
                copies+=1
    controls={}
    for panel in ['validation','final','reverse','mirror']:
        data=read(panel+'.json')
        rows=data['rows']
        assert len(rows)==len(read('initial.json')['inputs'][panel])
        assert all(r['case']==c|dict(target=r['case']['target']) for c,r in zip(read('initial.json')['inputs'][panel],rows))
        stats=read(panel+'-stats.json')['stats']
        for n in data['names']:
            assert stats[n]==summarize(rows,n)
        for r in rows:
            verify(r)
        free=[]; both=[]; joint=[]; different=[]; stable_free=[]; direct_lost=[]; late=[]
        for i,r in enumerate(rows):
            p=outcome(r,'never','primary')
            a=outcome(r,'transfer','primary')
            if not a['command'] and a['clean_500'] and a['settled_ms'] is None:
                free.append([i,r['case']['seed'],a['ball_500_m'],a['ball_500_mps'],a['stable_plant']])
            if len(r['sensor']['plans']['transfer']['checks'])==2 and a['command']:
                late.append(i)
            if r['sensor']['plans']['contact']['start']!=r['sensor']['plans']['transfer']['start']:
                different.append(i)
            for lane in LANES:
                g=outcome(r,'transfer',lane)
                if g['score']['supported']:
                    if g['digest']!=outcome(r,'always',lane)['digest']:
                        direct_lost.append([i,lane])
                if g['command'] and g['stable_plant'] and not g['score']['supported']:
                    stable_free.append([i,lane])
        for w in WIDTHS:
            both.append(sum(all(within(outcome(r,'transfer',l)['score'],w) for l in LANES) for r in rows))
        controls[panel]=dict(delayed=late,free_without_settle=free,both_by_width=both,
                              contact_different=different,new_motion_hits=direct_lost,
                              stable_swing_no_supported_return=stable_free)
    selected=read('settle.json')['rows']
    for i,r in enumerate(selected):
        for side in LANES:
            for n,decision in r['sensor']['plans'].items():
                g=outcome(r,n,side)
                if not decision['start']:
                    assert g['digest']==r['paths']['passive']['digest']
                elif g['first_release'] and (len(g['episodes'])==1 or g['episodes'][1]['start']>decision['start']):
                    gap=2*(decision['start']-g['episodes'][0]['stop'])
                    assert (gap>=202 if n.startswith('late') else gap<=138)
                if g['command']:
                    assert g['settled_ms'] is None or 2*(decision['start']-g['episodes'][0]['start'])<g['settled_ms']
    bundles={}
    for name in ['plant','receive','misses']:
        p=out/(name+'.json.gz')
        bundles[name]=check_replay(p) | dict(sha=sha(p),bytes=p.stat().st_size)
    ref=frozen['coordination']
    assert git('rev-parse','origin/coordination').decode().strip()==ref
    with tarfile.open(fileobj=io.BytesIO(git('archive','--format=tar',ref,'orders','reports'))) as tf:
        files={member.name:json.load(tf.extractfile(member)) for member in tf if member.name.endswith('.json')}
    orders={}
    for role in ['body','physics']:
        states={}
        for name,entry in files.items():
            if name.startswith('orders/') and role in entry['to']:
                ident=Path(name).stem
                reports=sorted(x for x in files if x.startswith('reports/'+ident+'/'+role+'/'))
                states[ident]=files[reports[-1]]['status'] if reports else 'none'
        orders[role]=states
    return dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),base=frozen['base'],coordination=ref,
                states=orders,patch=patch['sha256'],copied_traces=copies,controls=controls,archive=bundles)
if __name__=='__main__':
    result=audit()
    print('same clean replay arms',result['copied_traces'],'coordination orders', {role:[len(v),sum(i=='done' for i in v.values())] for role,v in result['states'].items()})
    print('audit',result['controls'])
    print('archive checks',result['archive'])
    if result['copied_traces']:
        (out/'verification.json').write_text(json.dumps(result,indent=2)+'\n')

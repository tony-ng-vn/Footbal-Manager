"""Record sibling dependencies and a short decision without changing frozen evidence."""
import json,hashlib,os,sys
from pathlib import Path
o=Path(__file__).resolve().parent
P=o.parent
C=P/'compression'
def load(p):return json.loads((o/(p+'.json')).read_text())
def contents(x):return hashlib.sha256(x.read_bytes()).hexdigest()
def record(dst,root,source):
    with (o/dst).open('x') as handle:
        for path in sorted(source):
            assert path.is_file() and not path.is_symlink(),path
            print(contents(path)+'  '+str(path.relative_to(root)),file=handle)
if sys.argv[1]=='reduction':
    r=load('decision')
    assert 'coMoving' not in r
    before=o/'decision-before-sole.json'
    with before.open('xb') as side:side.write((o/'decision.json').read_bytes())
    key=next(a for a in load('bearing') if a['U']==1 and not a['reserve'])
    pair=next(a for a in load('bearing') if a['U']==1 and a['reserve'])
    groups=lambda a:[q['groups'] if not q.get('guard') else 'guard' for q in a['trials']]
    r['minimalAirborne']=r.pop('minimal')
    r['coMoving']={'input':key['input'],'U_mps':1,'reserve_m':0,'cuts':[q['n'] for q in key['trials']],
       'groups':groups(key),'pairedReserve_m':pair['reserve'],'pairedGroups':groups(pair),
       'peakGap_m':max(q['peak'] for q in key['trials']),'workCheck':load('bearing-bound')[1]}
    r['next']='First test a single co-moving support with an explicit travel stop and a carrier work balance. Then test the stop arrival, real breakaway and the joint response. Retain the guard.'
    (o/'decision.json').write_text(json.dumps(r,indent=2)+'\n')
    print('Preserved the earlier decision and added the one-boot counterexample.')
    raise SystemExit
if sys.argv[1]=='files':
    record('MANIFEST.sha256',o,[p for p in o.iterdir() if p.is_file() and p.name not in {'MANIFEST.sha256','cpu.jsonl'}])
    print('Sealed the evidence except for the append-only CPU record.')
    raise SystemExit
assert sys.argv[1]=='dependencies'
deps=[C/x for x in ['PATCHES.json','lab.mjs','stress.mjs','angles.mjs','negative-1176.json','caller/trace.mjs','caller/controls.mjs','caller/crossing.mjs','caller/tapes/burst-starts.json','caller/tapes/height-free-r9-83167.json']]
deps.extend(C/r['file'] for r in json.loads((C/'PATCHES.json').read_text())['arms'].values() if r['file'])
for arm in ('reference','solver','caller','both'):
    deps.extend(C/'caller'/(x+'-'+arm+'.json') for x in ('pressure','oblique','ceiling'))
    deps.extend(C/'caller/paths'/(x+'-'+arm+ext) for x in ('stock','r9') for ext in ('.meta','.json.gz'))
deps.extend([P/'receipts/pinch-ideal.py',P/'receipts/pinch-ideal.json',P/'ball/rounded/witnesses.json'])
record('DEPENDENCIES.sha256',P,deps)
f=load('FREEZE')
a=load('limit')['reference'][0]
s=load('evidence-verified')
b=load('minimal')
def trials(q):return [t['groups'] if not t.get('fault') else 'guard' for t in q['trials']]
def panel(x):return {'rows':x['rows'],'runs':x['runs'],'maxGroups':x['worst'],'maxDx_m':max(r['dx'] for r in x['by']),
 'maxDv_mps':max(r['dv'] for r in x['by']),'symmetryChanges':len(x['symmetries']),'bad':len(x['bad']),
 'countChanges':[r[0] for r in x['names'] if len(set(r[1]))>1 or len(set(r[2]))>1]}
r={'decision':'hold','base':f['base'],'full':f['full']['sha256'],'solver':f['solver']['sha256'],
   'pressure':s['tallies']['pressure'],'historicalOpenInputs':82,'strictGuardInputs':41,
   'ideal':{'rigidLimit_ms':a['ms'],'settled_ms':a['model']['ms'],'momentumError_kg_mps':a['model']['deltaP'],'dv_mps':a['deltaV']},
   'cuts':[1,2,4,8,16,32],
   'external47':{'name':s['suspect'][0]['name'],'afterRecoil_mps':s['suspect'][0]['rate'],'groups':trials(b[0])},
   'minimal':{'U_mps':.2,'reserve_m':0,'groups':trials(b[2]),'pairedReserve_m':.002,'pairedGroups':trials(b[5])},
   'postFlags':load('chronology-checks')['flags'],
   'core':{k:panel(load('final-'+k+'-split')) for k in ['fixed','pressure','ceiling','oblique']},
   'paired':{k:panel(load('verified-'+k)['splits']) for k in ['dev','fresh','external']},
   'movingStopOracle':load('stop-check'),
   'next':'Test the actual recoil bound and its activation time in the joint solve, including driver work and true breakaway. Keep the 24-group guard.'}
assert b[5]['name']=='axial-0.288' and b[2]['name']=='axial-0.29'
with (o/'decision.json').open('x') as out:print(json.dumps(r,indent=2),file=out)
print(len(deps),'hashed dependencies and decision saved')

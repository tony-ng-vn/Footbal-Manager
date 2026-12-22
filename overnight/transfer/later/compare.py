from pathlib import Path
import os,json,hashlib,sys
out=Path(sys.argv[1])
d=Path(os.environ['D'])
groups={'original':[83167,2201,2202,2203,2204,2205],'fresh':[9894600,9894601],'heldout':[9885800,9885801]}
mode=sys.argv[2]
expected=[]
if mode in ['--all','--focal']:expected.append('replays/focal.json')
for g,starts in groups.items():
    if mode!='--all' and mode!='--'+g:continue
    for seed in starts:
        for v in (['base'] if g=='original' else ['base','ends','plans']):expected.append('data/'+str(seed)+'-'+v+'.json.gz')
    expected.extend(['data/'+g+'.json','data/'+g+'.csv'])
    if mode=='--all':expected.append('replays/'+g+'.json')
if mode=='--all':expected+=['results/challenge-original.json','results/challenge-fresh.json','results/role.json']
digest=lambda b:hashlib.sha256(b).hexdigest()
assert expected
checks={}
for name in expected:
    payload=(out/name).read_bytes()
    assert payload==(d/name).read_bytes(),name
    checks[name]=digest(payload)
print('Repeated byte-for-byte',len(expected),'files. SHA256 of the repeated digest map',digest(json.dumps(checks,sort_keys=True,separators=(',',':')).encode()))
print(json.dumps(checks,sort_keys=True))
for name in expected:(out/name).unlink()

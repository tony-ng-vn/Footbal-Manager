import os,json,gzip,sys
from pathlib import Path
from collections import Counter
def detailed(folder,keys):
    summary={}
    for key in keys:
        counters=Counter()
        examples=[]
        for f in sorted(folder.glob(key+'-*.json.gz')):
            group=json.load(gzip.open(f))
            for r in group['rows']:
                for arm,x in r['arms'].items():
                    id=[f.stem,r['key'],r['side'],arm]
                    old,now=x['old'],x['now']
                    common=old['clean'] and now['clean']
                    count='common' if common else 'other'
                    counters[count]+=1
                    if now.get('stop') and 'limb' not in now['stop']['reason']:
                        examples.append([id,'stop',now['stop']])
                    if x['d']['switch']:
                        counters[count+' switch']+=1
                        if not now['clean']:counters['switch stop']+=1
                    if x['d']['changed']:counters[count+' sequence']+=1
                    if x.get('check') and (not x['check']['preMotion'] or x['check']['preDecision'] or not x['check']['preBall']):
                        examples.append([id,'prefix',x['check']])
                    for side in ('A','B'):
                        if side not in old:continue
                        if now[side]['miss']!=old[side]['miss']:examples.append([id,side+' miss',old[side]['miss'],now[side]['miss'],common])
                        if old[side]['credit'] and not now[side]['credit']:examples.append([id,side+' loss'])
                        if old[side]['long'] and not now[side]['long']:examples.append([id,side+' sustained loss'])
                        if old[side]['unsupported']!=now[side]['unsupported']:counters[count+' unsupported']+=1
                    for i,e in enumerate(x['d']['deltas']):
                        prefix=count+(' later ' if i else ' first ')
                        counters[prefix+'n']+=1
                        if abs(e['us'])>100:
                            counters[prefix+'timing']+=1
                            if common:examples.append([id,'late',i,e['us']])
                        if e['deg']>1:counters[prefix+'direction']+=1
                        if e['forwardChange']:counters[prefix+('forwardLoss' if e['loss'] else 'forwardGain')]+=1
                        if not i and old['hits'][0]['exit']['z']<0:counters[prefix+'down']+=1
                    if old['clean'] and not now['clean']:examples.append([id,'lost complete'])
                    if arm=='active' and 'active' in r['was']:
                        if r['was']['active']['opportunity'] and not r['now']['active']['opportunity']:examples.append([id,'opportunity lost'])
                        if r['was']['active']['clear'] and not r['now']['active']['clear']:examples.append([id,'clearance lost'])
        print(key,dict(counters),examples[:8])
        summary[key]=dict(count=counters,diagnostic=examples)
    with (folder/'details.json').open('x') as f:json.dump(summary,f,indent=1)
if __name__=='__main__':detailed(Path(sys.argv[1]),sys.argv[2:])

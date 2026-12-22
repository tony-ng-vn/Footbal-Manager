"""The same opening is paired with itself at the same wait. Do not pool repeated starts."""
import sys,json,statistics,collections
from pathlib import Path
here=Path(__file__).parent
def read(name):
    records=[json.loads(r) for r in (here/name).read_text().splitlines()]
    result={(r['seed'],r['wait']):r for r in records}
    assert len(records)==len(result)==128
    return result

def summarize(pairs):
    summary={'pairs':len(pairs)}
    for label in ('received','clean'):
        summary[label]={ 'before':sum(a[label] for a,b in pairs), 'after':sum(b[label] for a,b in pairs),
          'gained':sum(not a[label] and b[label] for a,b in pairs), 'lost':sum(a[label] and not b[label] for a,b in pairs) }
    for label in ('terminal','first','kickTime','control','second'):
        summary[label+'Changes']=sum(a.get(label)!=b.get(label) for a,b in pairs)
    summary['secondPlayerChanges']=sum(a.get('second',{}).get('player')!=b.get('second',{}).get('player') for a,b in pairs)
    same=[(a['second'],b['second']) for a,b in pairs if a.get('second') and b.get('second') and a['second']['player']==b['second']['player']]
    if same:
        summary['sameSecondPlayer']={'pairs':len(same),'medianTimeChangeMs':statistics.median((b['time']-a['time'])*1000 for a,b in same),
          'medianIncidentSpeedChangeMps':statistics.median(b['before']-a['before'] for a,b in same)}
    summary['controlTransitions']=dict(collections.Counter((a.get('control','none')+'->'+b.get('control','none')) for a,b in pairs if a.get('control')!=b.get('control')))
    return summary

def report(name,old,new,first):
    assert set(old)==set(new)=={(s,w) for s in range(first,first+64) for w in (0,8)}
    pairs=[(old[key],new[key]) for key in sorted(old)]
    results={'group':name,'all':summarize(pairs),'byWait':{w:summarize([(a,b) for a,b in pairs if a['wait']==w]) for w in (0,8)}}
    results['openingsChanged']={k:len({a['seed'] for a,b in pairs if a.get(k)!=b.get(k)}) for k in ('received','clean','control','terminal')}
    results['changedLabels']=[{'seed':a['seed'],'wait':a['wait'],**{k:[a.get(k),b.get(k)] for k in ('received','clean','control')}} for a,b in pairs if any(a.get(k)!=b.get(k) for k in ('received','clean','control'))]
    results['pairedWaitEffectChanges']=sum((int(old[(s,8)]['received'])-int(old[(s,0)]['received']))!=(int(new[(s,8)]['received'])-int(new[(s,0)]['received'])) for s in range(first,first+64))
    print(json.dumps(results,indent=2))
    assert results['all']['firstChanges']==0 and results['all']['kickTimeChanges']==0

if __name__=='__main__':
    if sys.argv[1]=='dev': report('dev',read('../possession-before.jsonl'),read('possession-dev.jsonl'),9860000)
    else: report('held',read('possession-held-before.jsonl'),read('possession-held-after.jsonl'),9860800)

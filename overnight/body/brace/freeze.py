from pathlib import Path
import hashlib,json,datetime,sys,subprocess,statistics
out=Path(__file__).resolve().parent
lab=Path('research/phase1/body/brace')
sys.path.insert(0,str(lab))
from assess import load_slices, summarize, replay_decision
from candidates import RULES
from paired import outcome, LANES
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def read(name):
    return json.loads((out/name).read_text())
initial=read('initial.json')
assert sha(out/'initial.json')=='e0fc41904131518acd907fbebd6118452e1271444fcaba6bce1b67a3b0773771'
assert all(sha(Path(k))==v for k,v in initial['source'].items())
assert sha(out/'PROTOCOL.md')==initial['protocol']
_,_,dev=load_slices([out/'dev-a.json',out/'dev-b.json'])
_,_,quiet=load_slices([out/'quiet.json'])
versions=['strict','finite','retry','contact','flight','transfer']
scores={}
for name in versions:
    for panel,rows in [('dev',dev),('quiet',quiet)]:
        for row in rows:
            plan=replay_decision(RULES[name],row['sensor']['senses'])
            row['sensor']['plans'][name]=plan
        saved=read(panel+'-'+name+'.json')
        got=summarize(rows,name)
        assert got==saved['stats'][name]
        assert [json.loads(json.dumps(r['sensor']['plans'][name])) for r in rows]==[d['plans'][name] for d in saved['decisions']]
    summary=summarize(dev,name)
    starts=[r for r in dev if r['sensor']['plans'][name]['start'] is not None]
    eligible=(all(outcome(r,name,l)['score']['supported'] for r in quiet[:2] for l in LANES)
              and len({r['case']['seed'] for r in starts}) >= 2 and any(abs(r['case']['lateral'])>=12 for r in starts))
    groups=[summary[l] for l in LANES]
    slip=[outcome(r,name,l)['slip_mm']-r['paths']['passive']['slip_mm'] for r in dev for l in LANES]
    scores[name]=[int(not eligible),sum(g['comparisons']['never']['added_saved_falls'][0] for g in groups),
                  -len(summary['both']),-sum(g['supported'] for g in groups),-sum(g['stable'] for g in groups),
                  -sum(g['powered'] for g in groups),round(statistics.median(slip),6)]
chosen=min(scores,key=scores.get)
base=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
assert base==read('start.json')['head']
source={**initial['source'],**{str(p):sha(p) for p in lab.glob('*.py')}}
artifacts=['quiet.json','dev-a.json','dev-b.json','initial.json','start.json',
           *[panel+'-'+n+'.json' for n in versions for panel in ['dev','quiet']]]
assert len(read('feedback.json'))>=7
target=out/'frozen.json'
assert not target.exists()
report=dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),base=base,role='body',protocol=initial['protocol'],
            source=source,development={p:sha(out/p) for p in artifacts},selection='ineligible, added falls, -two way, -supported, -stable, -powered, median paired slip',
            scores=scores,selected=chosen,controls=initial['control'],other_diagnostic=['contact'],coordination='38e33b92d94c68ce96c3c90715a6892daf056bcf')
target.write_text(json.dumps(report,indent=2)+'\n')
print(chosen,scores,sha(target))

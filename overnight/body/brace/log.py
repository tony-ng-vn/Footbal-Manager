from pathlib import Path
import json,sys,datetime,hashlib
out=Path(__file__).parent
lab=Path('research/phase1/body/brace')
def read(path):
    return json.loads((out/path).read_text())
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def details(summary):
    report={}
    for k in ('primary','contrary'):
        s=summary[k]
        report[k]={i:s[i] for i in ('commands','powered','directed','supported','stable','stable_settled','falls','late_drag','full_mm')}
        report[k].update(added_saved_vs_never=s['comparisons']['never']['added_saved_falls'],
            stable_gained_lost_vs_never=s['comparisons']['never']['stable'],
            supported_gained_lost_vs_always=s['comparisons']['always']['supported'],
            settled_gained_lost_vs_never=s['comparisons']['never']['settled'],
            paired_mm=s['comparisons']['never']['median_full_mm'])
    return dict(both=summary['both'],refused=summary['refused'],unavailable=summary['unavailable'],
                deferred=summary['deferred'],**report)
def append(data):
    path=out/'feedback.json'
    rows=read(path) if path.exists() else []
    assert all(data['round']!=r['round'] for r in rows)
    data['utc']=datetime.datetime.now(datetime.UTC).isoformat()
    data['cpu_through_previous_job_s']=round(sum(json.loads(line)['cpu_s'] for line in (out/'cpu.jsonl').read_text().splitlines()),5)
    rows.append(data)
    path.write_text(json.dumps(rows,indent=2,allow_nan=False)+'\n')
if __name__=='__main__':
    num,name,hypothesis,change,feedback,decision,nxt=sys.argv[1:]
    baseline=name=='baseline'
    suffix='strict' if baseline else name
    dev=read('dev-'+suffix+'.json')
    quiet=read('quiet-'+suffix+'.json')
    names=['never','always','delay'] if baseline else [name]
    measured={n:details(dev['stats'][n]) | dict(quiet_both=quiet['stats'][n]['both']) for n in names}
    append(dict(round=num,hypothesis=hypothesis,change=change,
                command='paired.py {quiet,dev} OUTPUT always delay strict and devscore.py' if baseline else 'devscore.py'+(' '+suffix if suffix!='strict' else ''),
                inputs='9851600-607, each paired with its reversal. Quiet 9851610-614 and first reflection separately.',
                measured=measured,feedback=feedback,decision=decision,next=nxt,rule_sha=sha(lab/'candidates.py'),
                code_sha=sha(lab/'support.py'),direct_replays=dev['live_checks']))

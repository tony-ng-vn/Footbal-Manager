from pathlib import Path
import json,datetime,sys,hashlib
out=Path(__file__).parent
n=int(sys.argv[1])
f=out/'feedback.json'
items=json.loads(f.read_text())
assert not any(i['round']==n for i in items)
reports={g:json.loads((out/f'r{n}-{g}.json').read_text()) for g in ['quiet','dev']}
measures={g:dict(summary={a:{k:s[k] for k in ('n','falls','median_500_mm','median_full_mm','dragged','settled','commands','contacts','powered','directed','supported','lane_500_gained_lost') if k in s} for a,s in r['summary'].items()},paired={a:r['paired'][a]['passive'] for a in ['primary','contrary']},both=r['both_supported']) for g,r in reports.items()}
src=Path('research/phase1/body/next_touch')
hashes={file.name:hashlib.sha256(file.read_bytes()).hexdigest() for file in src.glob('*.py')}
arm=reports['dev']['response']
entry=dict(round=n,hypothesis=sys.argv[2],change=sys.argv[3],command='bash $D/run.sh $lab/experiment.py '+arm+' quiet'+(' --cancel' if 'cancel' in reports['quiet']['summary'] else '')+' then '+arm+' dev'+(' --recovery' if 'recovery' in reports['dev']['summary'] else ''),inputs='Same six quiet fixtures including mirror, two obliques and off-line miss, then 9851300-9851307, both lane requests versus passive.',files=[f'r{n}-quiet.json',f'r{n}-dev.json'],measured=measures,feedback=sys.argv[4],decision=sys.argv[5],next=sys.argv[6],source_sha256=hashes,utc=datetime.datetime.now(datetime.UTC).isoformat(),cpu_through_previous_job_s=round(sum(json.loads(line)['cpu_s'] for line in (out/'cpu.jsonl').read_text().splitlines()),5))
items.append(entry)
f.write_text(json.dumps(items,indent=2,allow_nan=False)+'\n')

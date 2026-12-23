from pathlib import Path
import atexit,csv,datetime,hashlib,json,re,shutil,sys
from log import read,append,sha
from audit import audit
out=Path(__file__).parent.resolve()
result=audit()
assert result['copied_traces']==5
assert read('verification.json')['controls']==result['controls']
assert read('verification.json')['archive']==result['archive']
assert read('patch-check.json')['sha256']==sha(out/'brace.patch')
assert read('frozen.json')['selected']=='transfer'
stats=read('final-stats.json')['stats']
assert len(stats['transfer']['both'])==3
assert all(stats['transfer'][l]['comparisons']['never']['added_saved_falls']==[5,0] for l in ['primary','contrary'])
assert all(x['status']=='done' for x in [dict(status=y) for y in result['states']['physics'].values()])
assert len(result['states']['body'])==0
assert sum(p['traces'] for p in result['archive'].values())==24
assert sum(p['consecutive_intervals'] for p in result['archive'].values())==687
rows=list(csv.DictReader((out/'requests.csv').open()))
assert len(rows)==1100
assert sum(1 for r in rows if r['panel']=='final' and r['arm']=='transfer' and not r['start_ms'])==24
totals={}
for lane in ['primary','contrary']:
    import collections
    counts=collections.Counter()
    sample=[r for r in rows if r['panel']=='final' and r['arm']=='transfer' and r['lane']==lane]
    for r in sample:
        if r['supported']=='True':
            counts[r['intended_boot']]+=1
        n=next(n for n in rows if n['panel']=='final' and n['arm']=='always' and n['seed']==r['seed'] and n['lane']==lane)
        if n['stable_under_50']=='False' and r['stable_under_50']=='True':
            counts['stable_from_deferral' if r['start_ms'] else 'stable_from_refusal']+=1
        if n['fall_from_push_ms'] and not r['fall_from_push_ms']:
            assert not r['start_ms']
            counts['fall_avoided_by_refusal']+=1
    totals[lane]=dict(counts)
print('source of stability gains',totals)
for f in ['HANDOFF.md','PROTOCOL.md','SETTLE.md','SETTLE-audit.md']:
    assert (out/f).read_bytes().isascii()
    for target in re.findall(r'\]\(([^)]+)\)',(out/f).read_text()):
        if target.startswith('http') or target=='resources.json': continue
        assert (out/target).exists(),target
for f,n in [('brace',14),('touch',10),('body',12),('footing',3)]:
    text=(out/('clean-'+f+'.txt')).read_text()
    assert 'Ran '+str(n)+' tests' in text and '\nOK\n' in text
tmp=out/(out/'clean-location.txt').read_text().strip()
assert tmp.name=='clean-kzw5ae02' and tmp.parent==out and not tmp.is_symlink()
assert all(sha(tmp/p)==sha(Path(p)) for p in read('patch-check.json')['paths'])
assert not (tmp/'.git').exists()
shutil.rmtree(tmp)
if sha(out/'record.py')==sha(out.parent/'next-touch'/'record.py'):
    (out/'record.py').unlink()
print('clean archive removed after byte checks')
append(dict(round='verification',hypothesis='Do the results survive a clean patch, light controller execution, mirrored inputs and strict travel and angle checks?',
 change='No controller change. Compare independent motion traces, audit replays and rerun tests against an extracted baseline.',
 command='cost.py, evidence.py, check_patch.py, unittest discover, diagnostic.py --join, audit.py and finish.py',
 inputs='Frozen controls including 8 validation and 32 final starts, 4 mirror and 4 rematched shoulder tests, development controls and separate settling probes.',
 measured=dict(source_of_gains=totals,mirrors=read('mirror-check.json'),archive=result['archive'],clean_tests=39,clean_replay_arms=5,
               exact_live_digests=6,angle_widths=[6,9,12,15,18],two_way=result['controls']['final']['both_by_width'],patch_sha=result['patch']),
 feedback='The first full quiet/settle archive wrapper expired without a completion meter. Two smaller exports passed. A clean copy matched the full final records and five saved replay arms. The initial hold rule offers no genuine two-way opportunity. Accelerating on rising load was uniquely damaging in a reversal.',
 decision='Reject authorization alone for gameplay. No new final hits versus immediate, five added falls per target versus never.',
 next='Compare a private ball-motion estimate and remaining landing time on new starts. Separate any change to the action deadline.'))
for r in read('feedback.json'):
    assert all(k in r for k in ['round','hypothesis','change','command','inputs','measured','feedback','decision','next'])
print('feedback',len(read('feedback.json')))
def finish():
    jobs=[json.loads(s) for s in (out/'cpu.jsonl').read_text().splitlines()]
    metered=round(sum(r['cpu_s'] for r in jobs),5)
    now=datetime.datetime.now(datetime.UTC)
    begin=datetime.datetime.fromisoformat('2026-12-22T11:25:36+00:00')
    data=dict(start_utc=begin.isoformat(),end_check_utc=now.isoformat(),elapsed_s=(now-begin).total_seconds(),completed_meter_records=len(jobs),cpu_s=metered,
              max_metered_job_cpu_s=max(x['cpu_s'] for x in jobs),max_after_admission_wall_s=max(x['wall_s'] for x in jobs),
              shared_job_ttl_s=40,unmetered_timeout='One receive plus miss export wrapper expired before a completion record. Its split replacements used 2.87 and 2.18 CPU s.',
              unmetered_timeout_allowance_s=10,with_timeout_allowance_s=round(metered+10,5),cpu_limit_s=195,
              method='CPU meter includes the simulation process, checks and child CPU. External queue and process launcher overhead are unmetered. The 10 s allowance for the interrupted wrapper is a reserve, not a measurement.')
    (out/'resources.json').write_text(json.dumps(data,indent=2)+'\n')
    print(data)
atexit.register(finish)

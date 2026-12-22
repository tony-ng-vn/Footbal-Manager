from pathlib import Path
import subprocess,json,hashlib,re,datetime,statistics
out=Path(__file__).resolve().parent
root=out.parents[1]
prev=out.parent/'next-touch'
def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def load(path):
    return json.loads(path.read_text())
files={Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json'}
trees=[Path(s[9:]) for s in git('worktree','list','--porcelain').splitlines() if s.startswith('worktree ')]
labs=[p/'research/phase1' for p in trees if (p/'research/phase1').is_dir()]
for p in [*labs,Path('research/experiments'),root]:
    for f in p.rglob('*'):
        if (f.is_file() and not f.is_symlink() and out not in f.parents and
            (f.suffix in ('.md','.py','.ts') or (f.suffix=='.json' and
             (p!=root or any(k in f.name.lower() for k in ('reserv','plan','protocol','frozen','seed','holdout','register')))))):
            files.add(f)
conflicts=[]
rx=re.compile(rb'(?<!\d)9851[6-9]\d\d(?!\d)')
for path in files:
    if path.stat().st_size > 8000000: continue
    hit=rx.search(path.read_bytes())
    if hit:
        conflicts.append([str(path.relative_to(root)) if root in path.parents else path.name,hit.group().decode()])
frozen=load(prev/'frozen.json')
assert all(sha(Path(k))==v for k,v in frozen['source'].items())
assert sha(prev/'PROTOCOL.md')==frozen['protocol']
receipt=load(root/'receipts/drive-check.json')
verified={}
for group,comparison in receipt.items():
    path=prev/(group+'.json')
    assert sha(path)==comparison['sha256']
    rows=load(path)['rows']
    verified[group]={}
    for arm,expected in comparison['arms'].items():
        results=[r[arm] for r in rows]
        falls=[g['fall_ms'] is not None for g in results]
        ref=[r['passive']['fall_ms'] is not None for r in rows]
        n=dict(falls=sum(falls),added=sum(a and not b for a,b in zip(falls,ref)),
               saved=sum(b and not a for a,b in zip(falls,ref)),
               early=statistics.median(g['slip_500_mm'] for g in results),
               full=statistics.median(max(g['soles_mm']) for g in results),
               unseen_at_500=sum(g['slip_500_mm']<50<=max(g['soles_mm']) for g in results),
               good=[[r['case']['seed'],r[arm]['settled_ms']] for r in rows if r[arm].get('score',{}).get('supported')])
        assert n['good']==[[seed,settled] for seed,angle,settled in expected['good']]
        for key in ('falls','added','saved','early','full','unseen_at_500'):
            assert abs(n[key]-expected[key])<1e-6
        verified[group][arm]=n
record=dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),head=git('rev-parse','HEAD'),
    worktrees=len(trees),phase1_dirs=len(labs),checked_files=len(files),conflicts=conflicts,receipt_match=verified)
(out/'start.json').write_text(json.dumps(record,indent=2)+'\n')
print(len(trees),len(labs),len(files),conflicts[:12],verified['final']['primary'],verified['final']['contrary'])

from pathlib import Path
import hashlib,subprocess,re,json,datetime
out=Path(__file__).parent
base=out.parents[1]
def git(*args):
    return subprocess.check_output(['git', *args],text=True).strip()
common=Path(git('rev-parse','--git-common-dir'))
trees=[Path(line[9:])/'research/phase1' for line in git('worktree','list','--porcelain').splitlines() if line.startswith('worktree ')]
files=[common/'football-research/holdouts.json']
for p in [base,Path('research/experiments'),*trees]:
    if not p.is_dir(): continue
    for f in p.rglob('*'):
        if f.is_file() and out not in f.parents and (f.suffix in ['.md','.py','.ts'] or (f.suffix=='.json' and (p!=base or any(k in f.name for k in ['frozen','seed','plan','holdout','protocol','register','reserve'])))):
            files.append(f)
rx=re.compile(rb'(?<!\d)985190[0-3](?!\d)')
hits=[f.name for f in files if f.stat().st_size<8000000 and rx.search(f.read_bytes())]
report={'utc':datetime.datetime.now(datetime.UTC).isoformat(),'registrations':len(trees),'files':len(files),'hits':hits}
for group,root in [('prior',out.parent/'next-touch'),('final',out)]:
    rows=json.loads((root/'final.json').read_text())['rows']
    def outward(c):return c['angle']*(1-2*c['foot'])
    full=[r['case']['seed'] for r in rows if outward(r['case'])>=7 and 22<=abs(r['case']['lateral'])<=26]
    receipt=[r['case']['seed'] for r in rows if r.get('passive',r.get('paths',{}).get('passive'))['settled_ms'] is not None]
    report[group]=dict(outward7_22to26Ns=full,settled=receipt)
print(report)
(out/'extra-check.json').write_text(json.dumps(report,indent=2)+'\n')
assert not hits

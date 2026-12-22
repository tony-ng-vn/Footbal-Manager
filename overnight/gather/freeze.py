"""Pin the actual engine, isolated build, outcome definitions and panel before running."""
import datetime,hashlib,json,os,subprocess,sys
from pathlib import Path
out=Path(__file__).resolve().parent
lab=Path('research/phase1/gather')
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def git(*args):
    return subprocess.check_output(['git','-c','core.fsmonitor=false',*args],env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')).decode().strip()
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
assert git('rev-parse','HEAD')==base
assert not git('diff','--exit-code',base,'--','src')
assert not git('ls-files','--others','--exclude-standard','--','src')
files=sorted(lab.glob('*.ts'))+[lab/'audit.py']
protocol=['protocol.md','decision-test.md','freeze.md','freeze.py','select-via-audit.json','select-cost-audit.json']
batches={f'val-{mode}-{j}':[9892500+10*j,10,45,mode] for mode in ('base','flip','swap') for j in range(2)}
frozen=dict(base=base,sourceTree=git('rev-parse',base+':src'),node=subprocess.check_output(['node','--version'],text=True).strip(),
    rule='via',batches=batches,files={str(p):sha(p) for p in files},protocol={k:sha(out/k) for k in protocol})
manifest=out/'locked.json'
tag=sys.argv[1]
if tag=='lock':
    assert not list(out.glob('val-*.json.gz'))
    assert not any('98925' in ' '.join(json.loads(row)['cmd']) for row in (out/'cpu.jsonl').read_text().splitlines())
    with manifest.open('x') as f:
        json.dump(dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),frozen=frozen),f,indent=1)
else:
    assert json.loads(manifest.read_text())['frozen']==frozen
print(tag,'locked',sha(manifest),flush=True)
if tag not in ('lock','verify'):
    assert tag in batches and not (out/(tag+'.json.gz')).exists()
    os.execvp('node',['node','--single-threaded','--v8-pool-size=1',str(lab/'study.ts'),str(out),tag,frozen['rule'],*map(str,batches[tag])])

"""Run from the assigned repo inside slot.py. Write only to the new copy folder."""
from pathlib import Path
import hashlib, io, json, os, re, resource, shutil, subprocess, sys, tarfile, time
out = Path(__file__).resolve().parent
prior = out.parent / 'moving'
repo = Path.cwd()
stage = sys.argv[1]
base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
original = prior / 'receive.patch'
work = out / '.disposable'
old, fixed, clean = [work / d for d in ('original', 'fixed', 'clean')]
lab = Path('research/phase1/receive')
scorer, tests = lab/'study.ts', lab/'receive.test.ts'
lib = Path.home() / 'Desktop/Footbal-Manager/node_modules'
node = ['node', '--single-threaded', '--v8-pool-size=1']
ledger = out / 'jobs.jsonl'
charged = sum(json.loads(line)['charge'] for line in ledger.read_text().splitlines()) if ledger.exists() else 0
budget = min(9.5, 20-charged)
if budget < 1: raise SystemExit('Budget guard reached')
start = time.monotonic()
os.environ.update(GIT_OPTIONAL_LOCKS='0', UV_THREADPOOL_SIZE='1', GIT_CEILING_DIRECTORIES=str(out))
active=[]
def run(wd, *args, expect=0, log=None):
    command = list(map(str,args))
    active.append(dict(cwd=str(wd), command=command))
    seconds=budget-(time.monotonic()-start)
    if seconds <= 0: raise SystemExit('Payload time guard reached')
    result = subprocess.run(command,cwd=wd,capture_output=True, timeout=seconds)
    active[-1]['exit']=result.returncode
    if log:
        with (out/log).open('xb') as f: f.write(result.stdout+result.stderr)
    if result.returncode != expect:
        print((result.stdout+result.stderr).decode(errors='replace')[:1100])
        raise SystemExit(f'Unexpected exit {result.returncode} from {command[0]}')
    return result.stdout
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def save(name, value):
    with (out/name).open('x') as f: json.dump(value,f,indent=2,sort_keys=True); f.write('\n')
def inventory():
    # Hash every file from both preceding deliveries and all source paths in the original patch.
    sources = re.findall(r'^diff --git a/(\S+) b/\1$',original.read_text(),re.M)
    assert len(sources)==17
    prior_files={str(p.relative_to(out.parent)):sha(p) for p in out.parent.rglob('*')
                 if out not in p.parents and p.is_file()}
    return {'baseline':base,'priorFiles':prior_files, 'worktree':{s:sha(repo/s) for s in sources}}
def strict(folder, name, expected):
    files=sorted((folder/lab).rglob('*.ts'))
    return run(folder,*node,lib/'typescript/bin/tsc','--noEmit','--strict','--target','es2023',
        '--module','esnext','--moduleResolution','bundler','--allowImportingTsExtensions',
        '--skipLibCheck','--typeRoots',lib/'@types','--types','node','--erasableSyntaxOnly',
        *[p.relative_to(folder) for p in files],expect=expected,log=name).decode()
def apply(folder,patch):
    for args in (['--check'],[]):
        run(folder,'git','apply',*args,'--whitespace=error',patch)
def prepare():
    assert not work.exists()
    assert run(repo,'git','rev-parse','HEAD').decode().strip()==base
    before=inventory()
    save('preserved.json',before)
    work.mkdir()
    shutil.copyfile(original,work/'source.patch')
    assert sha(work/'source.patch')==sha(original)
    assert run(repo,'git','hash-object',original).decode().strip()=='d30319cdef8b43cefff33dfc1ba90f603011b1db'
    archive=run(repo,'git','archive','--format=tar',base,'--','package.json','src',
        'research/receiver-scanning/players.ts','research/receiver-scanning/perception.ts',
        'research/small-match/evaluation/events.ts','tests/small-match.test.ts',
        'tests/small-player.test.ts','tests/eleven-outlets.test.ts')
    clean.mkdir()
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar: tar.extractall(clean,filter='data')
    shutil.copytree(clean,old)
    apply(old,work/'source.patch')
    assert all(sha(old/file)==digest for file,digest in before['worktree'].items())
    print('Original export applied and all 17 files match the untouched worktree.')
    diagnostic=strict(old,'original-strict.log',2)
    print(diagnostic.strip()[:800])
    assert diagnostic.count('error TS')==1 and 'study.ts(93,68): error TS2322' in diagnostic
    shutil.copytree(old,fixed)
def replace_once(path,needle,new):
    assert work in path.parents
    src=path.read_text()
    assert src.count(needle)==1
    path.write_text(src.replace(needle,new))
def regression():
    assert sha(fixed/scorer)==sha(old/scorer)
    replace_once(fixed/tests,"import { launch, receipt } from './score.ts'",
                 "import { launch, path, receipt } from './score.ts'\nimport { outcome } from './study.ts'")
    replace_once(fixed/tests, "  assert(!detail.second)", """  assert(!detail.second)

  // An empty focus has the same meaning as omitting the runner.
  const unfocused = outcome(replay, start.team, samples)
  assert.equal(unfocused.travel, undefined)
  assert.equal(outcome(replay, start.team, samples, runner).travel, path(replay, runner, 0, 1.2))
  assert.deepEqual(outcome(replay, start.team, samples, ''), unfocused)""")
    output=run(fixed,*node,'--test','--test-concurrency=1','--test-isolation=none','--test-reporter=tap',
        '--test-name-pattern=^a closing defender',tests,expect=1,log='original-focus.tap').decode()
    assert 'travel' in output and "''" in output and 'undefined' in output
    print('Original empty-focus regression failed as expected.')
def repair(name):
    if name=='red': regression()
    else: package(name)
def sections(data):
    chunks=re.split(rb'(?=^diff --git )',data,flags=re.M)
    assert chunks[0]==b''
    return {chunk.splitlines()[0]:chunk for chunk in chunks[1:]}
def package(name):
    if name!='package': return verify(name)
    assert (out/'original-strict.log').is_file() and (out/'original-focus.tap').is_file()
    replace_once(fixed/scorer, 'travel: focus && path(replay, focus, 0, 1.2)',
                 "travel: focus === undefined || focus === '' ? undefined : path(replay, focus, 0, 1.2)")
    # Replace only the two affected add-file sections, preserving the original order.
    source=(work/'source.patch').read_bytes()
    blocks=sections(source)
    assert len(blocks)==17 and b''.join(blocks.values())==source
    delta=[]
    for file in [scorer,tests]:
        chunk=run(fixed,'git','diff','--no-index','--binary','--full-index','--','/dev/null',file,expect=1)
        header=chunk.splitlines()[0]
        assert header in blocks and blocks[header]!=chunk
        blocks[header]=chunk
        d=run(work,'git','diff','--no-index','--binary','--full-index','--',Path('original')/file,Path('fixed')/file,expect=1)
        delta.append(d.replace(b'a/original/',b'a/').replace(b'b/fixed/',b'b/'))
    with (out/'focus.patch').open('xb') as f: f.write(b''.join(delta))
    with (out/'receive.patch').open('xb') as f: f.write(b''.join(blocks.values()))
    apply(clean,out/'receive.patch')
    assert all(sha(clean/p)==sha(fixed/p) for p in inventory()['worktree'])
    print('Corrected patch applied to a fresh base export and matched the intended copy.')
    strict(clean,'corrected-strict.log',0)
    print('Strict TypeScript passed for every exported research source and test.')
    tap=run(clean,*node,'--test','--test-concurrency=1','--test-isolation=none','--test-reporter=tap',
        lab/'moving/moving.test.ts', tests, 'tests/small-match.test.ts','tests/small-player.test.ts',
        'tests/eleven-outlets.test.ts',log='corrected-tests.tap').decode()
    assert '# pass 32' in tap and '# fail 0' in tap and '# skipped 0' in tap
    print('\n'.join(tap.splitlines()[-8:]))
def tree(folder):
    return {str(file.relative_to(folder)):sha(file) for file in sorted(folder.rglob('*')) if file.is_file()}
def verify(name):
    if name=='compare':
        data=json.loads(run(out,*node,out/'compare.mjs',old,clean,prior,log='comparison.json'))
        print('Archived scorer comparisons:',data['observations'])
        for row in data['rows']:
            print(row['seed'],row['arm'],row['outcome'],round(row['travel'],6))
    elif name=='audit':
        records=json.loads((out/'preserved.json').read_text())
        assert inventory()==records
        delta=work/'incremental'
        shutil.copytree(old,delta)
        apply(delta,out/'focus.patch')
        reference=tree(old)
        released=tree(clean)
        assert tree(delta)==released==tree(fixed)
        assert reference.keys()==released.keys()
        changed=[p for p in reference if reference[p]!=released[p]]
        assert set(changed)=={str(tests),str(scorer)}
        assert sha(original)==sha(work/'source.patch')
        for p in [out/'receive.patch',out/'focus.patch']:
            assert b'/Users/' not in p.read_bytes() and b'.disposable/' not in p.read_bytes()
            run(clean,'git','apply','--check','--reverse',p)
        run(repo,'git','apply','--check','--cached','--whitespace=error',out/'receive.patch')
        run(repo,'git','apply','--check','--whitespace=error',out/'focus.patch')
        diffs=[{'file':p,'old':reference[p],'new':released[p]} for p in changed]
        assert (out/'corrected-strict.log').read_bytes()==b''
        assert json.loads((out/'comparison.json').read_text())['observations']==7
        assert '# pass 32' in (out/'corrected-tests.tap').read_text()
        evidence={'base':base,'untouchedWorktreeFiles':len(records['worktree']),
           'priorFilesPreserved':len(records['priorFiles']),'originalPatchSha256':sha(original),
           'correctedPatchSha256':sha(out/'receive.patch'),'incrementalPatchSha256':sha(out/'focus.patch'),
           'identicalPathsInBothCorrectedExports':len(released),'changed':diffs,
           'controllerSha256':released['src/small-match/player.ts'],
           'strictBefore':'TS2322','strictAfter':'exit 0, no diagnostics','affectedTests':'32 passed, 0 failed',
           'bothPatchesReverseCheck':True,'baseIndexApplyCheck':True,'worktreeIncrementApplyCheck':True}
        save('audit.json',evidence)
        print('All exported paths match via either patch route:',len(released))
        print('Changed only:',changed)
        print('Unchanged worktree patch paths and prior files:',len(records['worktree']),len(records['priorFiles']))
    elif name=='finish':
        assert inventory()==json.loads((out/'preserved.json').read_text())
        assert json.loads((out/'audit.json').read_text())['correctedPatchSha256']==sha(out/'receive.patch')
        assert work==out/'.disposable' and not work.is_symlink()
        # Remove only the temporary copies made inside this newly created folder.
        shutil.rmtree(work)
    else: raise SystemExit('Unknown stage')
def execute():
    if stage=='original': prepare()
    else: repair(stage)
if __name__=='__main__':
    success=False
    try:
        execute()
        success=True
    finally:
        used=resource.getrusage(resource.RUSAGE_CHILDREN)
        cpu=used.ru_utime+used.ru_stime+time.process_time()
        entry={'stage':stage,'success':success,'cpu':round(cpu,4),'charge':round(cpu+.2,4),
               'elapsed':round(time.monotonic()-start,4),'commands':active}
        with ledger.open('a') as f: f.write(json.dumps(entry)+'\n')
        print(f'Payload CPU {cpu:.3f}s, cumulative charge {charged+cpu+.2:.3f}s')
    if success and stage=='finish':
        paths=[original]+[p for p in sorted(out.iterdir()) if p.is_file() and p.name not in ('SHA256SUMS',)]
        with (out/'SHA256SUMS').open('x') as f:
            for p in paths: f.write(sha(p)+'  '+os.path.relpath(p,out)+'\n')
        run(out,'shasum','-a','256','-c','SHA256SUMS')
        print('Verified checksum entries:',len(paths))

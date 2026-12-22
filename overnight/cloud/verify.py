"""Run the pinned Phase 1 match from a disposable git archive, optionally with reviewed patches."""
import argparse, hashlib, json, os, platform, subprocess, sys, tempfile
from pathlib import Path

BASE = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
REFERENCE = {
    (15, 83167): ('ef2ff3d261f6ef29cb62967fa8f4334e811a50e4e833872739adabc4bfd3e5a5',
                  '45cee34d6e88702715c988cfd39cb28ed48eff2344ae92a2700874322e180cef',
                  '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945'),
    (15, 2201): ('db709a6a2a57575a1ccc55453b94b3f0b841d0579529346af4cd6fe4dcc8a10d',
                 '5fb0cdf302b094a89cd9589e75930eae194507bfd5cb437a49a87ab54760378e',
                 '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945'),
    (5400, 83167): ('c67b732cb91c273edaf75f1dd86142085de0ab92bc21777264ae571359d0b105',
                    'ce37d34de293ef368be640f17b379873f55b128426ffd71cc506e38b26580d60',
                    'a670882f14c2313ea68fc2f572c5f2f12c0931cfd4ad93522577512c3ea123bb'),
    (5400, 2201): ('d366715c2eb44caaa475084279311e1fddcf1bb754dd029cc6b841440862563b', 'cfe550aa2ba5825bc8033a9b18928398e92beeef595db9e272426cc6e490fab4', '1823142267736b9f12977090ca0a3a593a6aee4fb1974a4766bdcf757143dd94'),
    (5400, 2202): ('b2e58eea0fed95251bf20ff8287e0df7ad71a395ca5c8d3a100af48eff4d5267', '3da12adeceb79f5ccbb54c1bc1ef4a0ef60d46f8a4140c56d978e6fc9c8c68e2', '193de9ff6ff96366a39e94e106a7f8dc5d2691cfb53ee0dea4f158d3cd6778da'),
    (5400, 2203): ('8ec4fe9e98de79334c9ec956edefb1ae60b055e293fd1e2bf99d1ee40a62686c', '34b7a17458d38b037b3c626154be7210fe9c5847d7fad5fbf8b5477a0267e81c', '786b8ca797a78aff0ca666208500ef5e90d2b3af3d23017cbdd3fcbeb628cb18'),
    (5400, 2204): ('321ae9ef46320f23ec26899aae3044acbf74d13492554bb61770692a96b97dcd', '37bb72558c0aeac74210b974d46e486c8bca68e25b977b334f8d4c23f7ffd64e', '5f21c379918e70b13a2dac8146f2318e45354643a1027208e37f12c4f3b0ef1c'),
    (5400, 2205): ('9b02816d8762c4086dbd3795b68b3baee08a3f0a9f03b7e0769c8fd03a4138fe', 'ceb0821b04cbe8c97cb84927367434fedddf6dd9d9d3418e85288a65bd760c33', '39f2ecca1b1fe7c0a0b6111dbb276ba899db020a371c75b629a6ef1fb8e8cc77'),
}
def emit(**args):
    print(json.dumps(args, separators=(',',':')), flush=True)

def hashes(row):
    return tuple(row[key] for key in ('eventHash','finalHash','coachHash'))

def single(directory, label, seed, seconds):
    command = ['node','tools/play-match.ts','--seed',str(seed),'--seconds',str(seconds)]
    row = json.loads(subprocess.check_output(command, cwd=directory, timeout=600, text=True))
    emit(stage=label, result=row)
    if (row['actors'], row['tick'], row['seed'], row['seconds']) != (22, 20*seconds, seed, seconds):
        raise SystemExit('Invalid or incomplete match')
    if label == 'reference' and (seconds, seed) in REFERENCE and hashes(row) != REFERENCE[seconds, seed]:
        raise SystemExit('Baseline differs from the recorded hashes. Investigate before comparing changes.')
    return hashes(row)

def run():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--full', action='store_true', help='also run six historical full matches per build')
    args.add_argument('--tests', action='store_true', help='run the unit suite and type check with existing project dependencies')
    args.add_argument('patch', type=Path, nargs='*', help='trusted source patches to apply in the order given')
    options = args.parse_args()
    root = Path.cwd().resolve()
    if not (root/'cloud/env.sh').is_file() or not (root/'tools/play-match.ts').is_file():
        raise SystemExit('Start from the football repository root')
    if subprocess.run(['git','cat-file','-e',BASE+'^{commit}'],stderr=subprocess.DEVNULL).returncode:
        raise SystemExit('Missing pinned commit. Use a checkout containing review/physical-player at '+BASE)
    if options.tests and not (root/'node_modules/.bin/tsc').is_file():
        raise SystemExit('Use the already prepared Football environment with the root dependencies for --tests')
    node = subprocess.check_output(['node','-v'], text=True).strip()
    if int(node.lstrip('v').split('.')[0]) < 24: raise SystemExit('Use Node 24 or newer')
    patches = [(p.name, p.read_bytes()) for p in options.patch]
    emit(base=BASE, node=node, os=platform.system(), arch=platform.machine(),
         patches=[{'name':name, 'sha256':hashlib.sha256(data).hexdigest()} for name, data in patches])
    with tempfile.TemporaryDirectory(prefix='football-phase1-') as tmp:
        work = Path(tmp).resolve()
        if root in work.parents: raise SystemExit('Set TMPDIR outside this checkout')
        with tempfile.TemporaryFile(dir=work) as archive:
            subprocess.run(['git','archive','--format=tar',BASE],stdout=archive,check=True)
            archive.seek(0)
            subprocess.run(['tar','-xf','-'],cwd=work,stdin=archive,check=True)
        cases = [(15,83167),(15,2201)]
        if options.full: cases += [(5400,seed) for seed in (83167,2201,2202,2203,2204,2205)]
        baseline = {(length,seed):single(work,'reference',seed,length) for length,seed in cases}
        for name, data in patches:
            for flags in (['--check'], []):
                subprocess.run(['git','apply','--whitespace=error-all',*flags,'-'],input=data,cwd=work,check=True,
                               env={**{k:v for k,v in os.environ.items() if not k.startswith('GIT_')},
                                    'GIT_CEILING_DIRECTORIES':str(work.parent)})
            emit(applied=name)
        for length, seed in cases:
            stock = baseline[length,seed]
            observed = single(work,'candidate',seed,length) if patches else stock
            if length==15 and observed != single(work,'repeat',seed,length):
                raise SystemExit('Non-repeating output on seed '+str(seed))
            emit(seed=seed,seconds=length,changed=[k for k,b,c in zip(('events','final','coach'),stock,observed) if b!=c])
        if options.tests:
            for name in ('package.json','package-lock.json'):
                if (work/name).read_bytes() != (root/name).read_bytes():
                    raise SystemExit('Manifest changed. This check cannot reuse the installed dependencies.')
            (work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
            tests = sorted(str(p.relative_to(work)) for p in (work/'tests').glob('*.test.ts'))
            if not tests: raise SystemExit('Missing tests')
            for command in [['node_modules/.bin/tsc','--noEmit'],['node','--test','--test-concurrency=1',*tests]]:
                subprocess.run(command,cwd=work,stdout=sys.stderr,check=True,timeout=900)
        emit(status='passed',cases=len(cases),short_replays_repeated=2,tests=options.tests,patch_count=len(patches))

if __name__ == '__main__':
    run()

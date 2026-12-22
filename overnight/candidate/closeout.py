"""Verify the frozen files, preserve the portable sources and record versions."""
from pathlib import Path
from hashlib import sha256
import json,os,subprocess as sp,shutil,sys
here=Path(__file__).resolve().parent
repo=Path.cwd()
def text(*args):return sp.check_output(args).decode().strip()
def sha(p):return sha256(p.read_bytes()).hexdigest()
def load(file):return json.loads((here/file).read_bytes())
def write(file,obj):
    with (here/file).open('x') as out:print(json.dumps(obj,indent=2),file=out)
scope=load('scope.json')
assert text('git','rev-parse','HEAD')==scope['base']
assert not text('git','diff','--cached','--name-only')
assert not os.path.lexists(repo/'node_modules')
assert not (here/'Player Lab.mp4.part.mp4').exists()
assert not any(p.is_dir() for p in here.glob('regenerate.*'))
assert not any(p.is_dir() for p in here.glob('proof with spaces *'))
assert not any(p.is_dir() for p in here.glob('decode.*'))
assert not any(p.is_dir() for p in here.glob('comparison.*'))
files=scope['paths']
for name,row in files.items():assert sha(repo/name)==row['sha256'],name
assert set(text('git','diff','--name-only','HEAD').splitlines())=={name for name in files if name.startswith(('src/','tests/'))}
observed=set(text('git','ls-files','--others','--exclude-standard','--','player.html','research/phase1').splitlines())
assert observed=={name for name in files if not name.startswith(('src/','tests/'))}
assert not text('git','diff','--check')
assert len(load('feedback.json'))==11
assert [x['round'] for x in load('feedback.json')]==list(range(1,12))
for name in ('candidate.patch','candidate-after-joint.patch'):
    assert sha(here/name)==scope[name]['sha256']
    assert not text('git','apply','--reverse','--check','--whitespace=error-all',str(here/name))
assert sha(here.parent/'watch'/'Player Lab.html')==sha(here/'Player Lab - Original.html')
for fn in ('episodes.json','time-map.json','continuity.json','independent.json','parity-export.json','Player Lab.html','browser1.json','geometry-matched.json'):
    assert b'/Users/' not in (here/fn).read_bytes(),fn
src=repo/'research/phase1/candidate'
orig=here/'before-export.html'
if orig.exists():
    assert not orig.is_symlink() and sha(orig)=='5e6295d8687afbaa59a9d8c7d8fc277dbba3588ada7d9a996ee11a8401a5efba'
    assert sha(orig) in (here/'freeze.log').read_text()
    assert sha(orig)==load('parity.json')['htmlSha256']
    orig.unlink()
    print('Removed only the superseded pre-export HTML after checking its exact saved digest.')
assert (here/'Player Lab.html').is_file()
dest=here/'scripts'
if not dest.exists():shutil.copytree(src,dest)
assert not dest.is_symlink() and len(list(dest.iterdir()))==25
for name in src.iterdir():assert sha(name)==sha(dest/name.name)
print('25 portable scripts and source files match. 29 approved files remain identical.')
modules=Path(os.environ['WATCH_MODULES'])
versions=dict(macOS=text('/usr/bin/sw_vers','-productVersion'),arch=text('uname','-m'),git=text('git','--version'),
    python=sys.version.split()[0],node=text('node','--version'),chrome=load('browser1.json')['chrome'],
    renderer=load('browser1.json')['scene']['renderer'],ffmpeg=text('ffmpeg','-version').splitlines()[0],
    ffprobe=text('ffprobe','-version').splitlines()[0],
    clang=text('/Library/Developer/CommandLineTools/usr/bin/clang','--version').splitlines()[0],
    modules={name:json.loads((modules/name/'package.json').read_bytes())['version'] for name in ['three','vite','playwright-core','typescript']},
    inputs={str(p):sha(p) for p in map(Path,['package.json','public/motion/actions.bin','src/body/contacts.ts','src/body/match.ts','src/body/animation.ts','src/match-view/timeline.ts','src/eleven/match.ts'])})
if not (here/'versions.json').exists():write('versions.json',versions)
assert load('versions.json')==versions
print(json.dumps(versions,indent=2))
print(text('git','status','--branch','--short','--untracked-files=normal'))
print('No real index changes. No lab process link, partial movie, private index or temporary module directory left.')

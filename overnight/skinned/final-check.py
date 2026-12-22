"""Validate the local delivery without opening a browser or invoking an encoder."""
import base64,hashlib,html.parser,json,os,re,subprocess
from pathlib import Path
O=Path(os.environ['O'])
F=Path(os.environ['F'])
L=Path(os.environ['L'])
E=O/'evidence'
def read(p): return json.loads(p.read_text())
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
reviewed='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==reviewed and not git('diff','--cached','--name-only')
assert git('diff','--name-only')=='src/body/controller.ts'
patches=read(O/'patch-audit.json')
assert set(patches['fileDigests'])==set(git('ls-files','--others','--exclude-standard','--','research/phase1').splitlines()+['src/body/controller.ts'])
for name,h in patches['fileDigests'].items():assert digest(Path(name))==h
for name,row in patches['patches'].items():assert digest(O/name)==row['sha256']
assert (O/'skinned.patch').read_bytes()==(F/'feet.patch').read_bytes()+(O/'skinned-increment.patch').read_bytes()
guard=(Path(os.environ['W'])/'watch.patch').read_text().split('diff --git a/research/phase1/watch/hardware.mjs ')[1].split('diff --git ')[0].split('@@\n',1)[1]
assert ''.join(l[1:] for l in guard.splitlines(keepends=True) if l.startswith('+'))==(L/'hardware.mjs').read_text()
print('Base, scope, 29 worktree digests, two patch digests, prerequisite prefix and hardware guard passed.')
page=O/'Two-foot lab.html'
doc=page.read_text()
assert digest(page)=='614b973f906cf4c15f08776fdc58a83ab23084490141823f0eb887a75b9956b5'
assert base64.b64encode((F/'traces.json.gz').read_bytes()).decode() in doc
assert base64.b64encode(Path('public/motion/actions.bin').read_bytes()).decode() in doc
assert 'default-src \'none\'' in doc and '/Users/' not in doc
assert 'type="module" src=' not in doc
assert read(E/'skin.json')==json.loads(doc.split('<script id="readings" type="application/json">')[1].split('</script>')[0])['audit']
print('Final HTML, embedded movement, trace, audit and offline policy passed.')
runs=[read(E/('browser'+str(n)+'.json')) for n in [1,2]]
for run in runs:
    assert run['smoke']=='passed' and run['offline'] and not run['errors']
    assert 'Metal' in run['scene']['backend'] and 'Metal' in run['reloaded']['backend']
    assert run['maxMarkerErrorMm']<.001 and run['maxBallErrorM']<1e-6
    assert run['mobileOverflow']==0
    for sample in run['playback']: assert abs(sample['elapsed']*sample['rate']/1e3-sample['advanced']/120)<.003
    assert run['guard']['seconds']<48
assert 'movie' not in runs[1]
bounds=[r['marginPx'][1] for r in runs[1]['landmarks'] if r['tag']=='boots']
assert len(bounds)==2 and min(bounds)>57
video=O/'Two-foot lab.mp4'
film=runs[0]['movie']
assert film['bytes']==video.stat().st_size<12000000
assert film['encoder']=='h264_videotoolbox' and not film['allowSoftware']
assert film['fps']==20 and film['frames']==272 and film['probe']['codec_name']=='h264'
decode=read(E/'movie-check.json')
assert decode['hardwareDecode'] and decode['decoded']==decode['presentationTimesChecked']==272
assert len(list((E/'film').glob('*.jpg')))==decode['reviewSamples']==9
assert len(list((O/'stills').glob('*.jpg')))==8
for name in runs[1]['stills']: assert (O/'stills'/(name+'.jpg')).stat().st_size>50000
print('Both Metal receipts, corrected close-ups, stills, VideoToolbox movie and 272 decoded frames passed.')
feedback=read(O/'feedback.json')
assert [r['round'] for r in feedback]==list(range(1,9))
assert all(read(E/'rounds'/('round'+str(r['round'])+'.json'))==r for r in feedback)
handoff=(O/'HANDOFF.md').read_text()
assert handoff.isascii()
links=re.findall(r'\]\(([^)]+)\)',handoff)
for s in links:assert (O/s.strip('<>')).is_file(),s
logs=[json.loads(s) for s in (O/'cpu.jsonl').read_text().splitlines()]
charge=sum(r['charge'] for r in logs)
assert charge<125 and max(r['wall'] for r in logs)<58
print(len(links),'handoff links and',len(feedback),'feedback records passed.')
print('Ledger before this verification:',len(logs),'admitted jobs; child CPU',round(sum(r['cpu'] for r in logs),3),'s; charge',round(charge,3),'s.')
print('Known rejected trials, including log-wrapper mismatch:',[r['name'] for r in logs if r['status']])
files=[page,video,O/'HANDOFF.md',O/'protocol.md',O/'skinned.patch',O/'skinned-increment.patch',O/'feedback.json',O/'patch-audit.json',O/'reproduce.sh',O/'run.sh',O/'timed.py',O/'patches.py',O/'final-check.py',E/'browser1.json',E/'browser2.json',E/'movie-check.json',E/'skin.json',E/'reproduce.log',E/'parity.log',*sorted((O/'stills').glob('*.jpg'))]
manifest=O/'SHA256SUMS'
manifest.write_text(''.join(digest(p)+'  '+str(p.relative_to(O))+'\n' for p in files))
for p in files: print(p.name,p.stat().st_size,digest(p))

"""Verify the saved handoff from the study checkout. No browser or rendering."""
from hashlib import sha256
from pathlib import Path
from urllib.parse import unquote
import re,sys,json,subprocess,gzip
s=Path(__file__).resolve().parent
root=Path.cwd()
def sha(p):
    return sha256(p.read_bytes()).hexdigest()
def read(stem):
    return json.loads((s/(stem+'.json')).read_bytes())
def verify(folder,manifest):
    rows=manifest.read_text().splitlines()
    for line in rows:
        digest,name=line.split('  ',1)
        assert sha(folder/name)==digest,name
    return len(rows)
def git(*args):
    return subprocess.check_output(['git',*args]).decode().strip()
def logged(name):
    return (s/'checks'/name).read_text()
def staticpaths():
    files=[p for p in s.rglob('*') if p.is_file() and p.name not in
        ['cpu.jsonl','.DS_Store','proof.log','verify-manifest.log'] and p!=s/'SHA256SUMS']
    assert all(not p.is_symlink() for p in files)
    return sorted(files)
def verify_docs():
    refs=0
    for p in [s/'HANDOFF.md',s/'REPLAY.md',s/'VERIFICATION.md',s/'selection.md',s/'protocol.md',s/'turf-plan.md']:
        text=p.read_text()
        assert text.isascii(),p
        assert not re.search(r'[ \t]+$',text,re.M),p
        for part in re.findall(r'\]\(([^)]+)\)',text):
            if part.startswith('https://'): continue
            path=s/unquote(part.strip('<>'))
            if path==s/'SHA256SUMS': continue
            assert path.exists(),(p,part)
            refs+=1
    return refs
def inspect():
    prior=verify(s.parent,s.parent/'SHA256SUMS')
    inputs=verify(s/'inputs',s/'inputs'/'SHA256SUMS')
    frozen=verify(root,s/'freeze.sha256')
    assert prior==27 and inputs==5
    audit=read('patch-audit')
    assert git('rev-parse','HEAD')==audit['base']=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
    assert not git('diff','--cached','--name-only')
    assert not git('diff','--check','--','src/body','research/phase1')
    docs=(s/'VERIFICATION.md').read_text()
    assert audit['tree'] in docs and audit['base'] in docs
    assert all(audit[k] for k in ['unchangedRealIndex','exactPrerequisites','strictForwardAndReverse','identicalTrees'])
    assert len(audit['fileDigests'])==65
    for name,digest in audit['fileDigests'].items():
        assert sha(root/name)==digest,name
    for name,meta in audit['patches'].items():
        p=s/name
        assert sha(p)==meta['sha256'] and meta['sha256'] in docs
        assert p.stat().st_size==meta['bytes']
        assert p.read_bytes().count(b'diff --git ')==meta['files']
    assert (s/'stance.patch').read_bytes()==(s.parent/'skinned.patch').read_bytes()+(s/'stance-increment.patch').read_bytes()
    assert len(list(s.rglob('*.html')))==1
    offline=read('offline')
    assert sha(s/'Support study.html')==offline['html'] and offline['html'] in docs
    assert offline['browser'] is False
    assert 'Project TypeScript passed.' in logged('regress-final.log')
    assert 'pass 42' in logged('regress-final.log') and 'fail 0' in logged('regress-final.log')
    assert 'pass 7' in logged('core-only.log') and 'fail 0' in logged('core-only.log')
    assert 'offline complete' in logged('portable-rebuild.log')
    for group in ['offline','stance','roll','pressure','geometry']:
        assert group+' complete' in logged('rebuild-'+group+'.log')
    probes=[json.loads(row) for row in logged('portable-rebuild.log').splitlines() if row.startswith('{"source"')]
    q,=probes
    assert q['loads']==14 and q['poses']==259 and q['routes']==28
    assert q['scrubReloadRecovered'] and q['explicitSelectorRecovered']
    assert q['centreErrorMm']==q['gapErrorMm']==q['stepError']==0
    assert all(x in (s/'REPLAY.md').read_text() for x in [e['suffix'] for e in read('events')['routes']
        if e['mode']=='stride' and (e['name']=='otherLane' or (e['side']=='Right' and e['name'] in ['wide','reference']))])
    rounds=read('feedback')
    assert [r['round'] for r in rounds]==list(range(1,23))
    for row in rounds:
        assert all(row.get(key) for key in ('hypothesis','change','command','inputs','outcome','feedback','decision','next')),row['round']
    assert rounds[-1]['outcome']['finalPatchFiles']==len(audit['fileDigests'])
    assert read('summary')['groundForce'] is None
    refs=verify_docs()
    print('Matched',prior,'earlier files,',inputs,'inputs,',frozen,'frozen source paths,',len(audit['fileDigests']),'patch paths,',refs,'local links and',len(rounds),'feedback records.')
def usage():
    jobs=[json.loads(row) for row in (s/'cpu.jsonl').read_text().splitlines()]
    assert max(q['wall'] for q in jobs)<35
    charged=sum(q['charge'] for q in jobs)
    assert charged<95
    print('Admitted before this check',len(jobs),'longest s',max(q['wall'] for q in jobs),
          'child CPU s',round(sum(q['cpu'] for q in jobs),4),'charged s',round(charged,4))
if __name__=='__main__':
    usage()
    inspect()
    subprocess.run([sys.executable,'-B',s/'report.py'],check=True)
    manifest=s/'SHA256SUMS'
    if sys.argv[1:]==['--write']:
        paths=staticpaths()
        manifest.write_text(''.join(sha(p)+'  '+str(p.relative_to(s))+'\n' for p in paths))
    if manifest.exists():
        count=verify(s,manifest)
        assert len(staticpaths())==count
        print('Verified manifest entries',count,'sha256',sha(manifest))

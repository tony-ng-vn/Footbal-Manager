"""Rebuild the final credited file and repeat both numerical comparisons in scratch."""
from pathlib import Path
from hashlib import sha256
import gzip, json, os, subprocess, sys, tempfile, time
s=Path(os.environ['S'])
e=s/'evidence'
root=Path(os.environ['W'])
final=s/'Inspect the pass.html'
info=json.loads((s/'packaging.json').read_text())
def node(file,*args):
    call=subprocess.run(['node','--single-threaded',root/file,*args],stdout=subprocess.PIPE,text=True,check=True)
    print(call.stdout.splitlines()[-1],flush=True)
def report(path):
    return json.loads(gzip.decompress(path.read_bytes()))
mode=sys.argv[1]
assert mode in ['dev','held']
if time.time()-int(os.environ['ADMISSION_START'])>33:
    raise SystemExit('Insufficient time for a new pack after waiting. No build started.')
with tempfile.TemporaryDirectory(prefix='surface-rebuild-') as tmp:
    html=Path(tmp)/final.name
    node('pack.mjs',html)
    assert html.read_bytes()==final.read_bytes()
    assert sha256(html.read_bytes()).hexdigest()==info['final']
    print('Byte-identical rebuild of the final credited file.',flush=True)
    if time.time()-int(os.environ['ADMISSION_START'])>35-(10 if mode=='dev' else 7):
        raise SystemExit('Byte rebuild verified. Insufficient time for the additional repeat.')
    out=Path(tmp)/mode
    node('proof.mjs',html,out,mode)
    rerun=report(out.with_suffix('.json.gz'))
    prior=report(e/('proof2.json.gz' if mode=='dev' else 'held.json.gz'))
    assert prior['page']==info['tested' if mode=='dev' else 'final']
    assert rerun['page']==info['final']
    assert prior['module']==rerun['module']==info['module']
    assert prior['results']==rerun['results']
    assert len(rerun['results'])==(21 if mode=='dev' else 12)
    print(mode,len(rerun['results']),'same source, stock, trimmed, reversed and page records. Byte-identical rebuild.')
    if mode=='dev' and sys.argv[2:]==['--save']:
        for ext in ['.json.gz','-timing.json']:
            with (e/('final'+ext)).open('xb') as f:
                f.write(Path(str(out)+ext).read_bytes())
    if mode=='dev':
        assert rerun==report(e/'final.json.gz')

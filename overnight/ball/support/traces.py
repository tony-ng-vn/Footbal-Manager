"""Lossless storage only. Each complete measurement and replay is a separate file."""
import gzip, hashlib, json, sys
from pathlib import Path
base=Path(__file__).parent
manifest=base/'trace-files.json'
def sha(s):return hashlib.sha256(s).hexdigest()
op=sys.argv[1]
assert op in ['save','expand','verify']
if op=='save':
    names=sorted(f.name for f in base.glob('*-raw.json') if f.stat().st_size>2000000)
    assert names
    refs=[]
    for name in names:
        f=base/name
        z=base/(name+'.gz')
        data=f.read_bytes()
        if not z.exists():z.write_bytes(gzip.compress(data,compresslevel=3,mtime=0))
        assert gzip.decompress(z.read_bytes())==data
        refs.append(dict(name=name,bytes=len(data),sha256=sha(data),compressed=z.stat().st_size))
    if manifest.exists():assert json.loads(manifest.read_text())==refs
    else:manifest.write_text(json.dumps(refs,indent=2)+'\n')
    for record in refs:
        f=base/record['name']
        assert sha(f.read_bytes())==record['sha256']
        f.unlink()
else:
    refs=json.loads(manifest.read_text())
    for record in refs:
        f=base/record['name']
        data=gzip.decompress((base/(f.name+'.gz')).read_bytes())
        assert sha(data)==record['sha256']
        if op=='expand' and not f.exists():f.write_bytes(data)
        if f.exists():assert f.read_bytes()==data
print('Lossless',op,len(refs),'whole files',sum(e['bytes'] for e in refs),'to',sum(e['compressed'] for e in refs),'bytes')

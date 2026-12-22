from pathlib import Path
import hashlib,sys
p=Path(__file__).parent
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
out=p/'MANIFEST.sha256'
entries=[f for f in sorted(p.rglob('*')) if f.is_file() and f.name not in ['MANIFEST.sha256','jobs.log','usage.tsv']]
lines=''.join(sha(f)+'  '+str(f.relative_to(p))+'\n'for f in entries)
if sys.argv[1]=='write':
 assert not out.exists()
 out.write_text(lines)
assert lines==out.read_text()
print(len(entries),'static files, verified manifest',sha(out))

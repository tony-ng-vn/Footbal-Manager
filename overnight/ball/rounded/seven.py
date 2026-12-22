from pathlib import Path
import subprocess,tempfile,hashlib
p=Path(__file__).parent;src=p/'versions/stock';path='src/small-match/rules/contact.ts'
dest=p/'versions/r7'
dest.mkdir(exist_ok=True)
patch=p.parent/'round7.diff'
with tempfile.TemporaryDirectory(dir=p) as d:
 a=Path(d)/path
 a.parent.mkdir(parents=True)
 a.write_bytes((src/'contact.ts').read_bytes())
 subprocess.run(['git','apply','--no-index','--check',str(patch)],cwd=d,check=True)
 subprocess.run(['git','apply','--no-index',str(patch)],cwd=d,check=True)
 h=subprocess.check_output(['git','hash-object',str(a)]).decode().strip()
 assert h.startswith('c28ad44')
 for n,b in [('contact.ts',a.read_bytes()),('ankle.ts',(src/'ankle.ts').read_bytes())]:
  f=dest/n
  if f.exists():assert f.read_bytes()==b
  else:f.write_bytes(b)
 print('R7',h,'unchanged patch SHA256',hashlib.sha256(patch.read_bytes()).hexdigest())

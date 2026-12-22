"""Use the existing observer on a specific temporary source without changing the original."""
from pathlib import Path
import sys,subprocess as sp,hashlib,json,tempfile,os
p=Path(__file__).resolve().parent
def H(b):return hashlib.sha256(b).hexdigest()
def J(f):return json.loads(f.read_bytes())
def rewrite(text,a,b):
 assert text.count(a)==1,a
 return text.replace(a,b)
def render(name):
 s=(p/'rapid-read.mjs').read_text()
 s=rewrite(s,"d=fileURLToPath(new URL('.',import.meta.url))","d=process.argv[3]+'/'")
 l=s.index("const git=");r=s.index("import {gunzipSync}")
 file='Joint.patch' if name=='joint' else 'roll/roll.patch'
 s=s[:l]+"const p=d+'../"+file+"'\nassert.equal(sha(readFileSync(p)),process.argv[4])\n"+s[r:]
 s=rewrite(s,'[83167,2201,2203]','[2201,2203,2204]')
 s=rewrite(s,"d+'rapid-'+seed","d+'speed-"+name+"-'+seed")
 s=rewrite(s,"'full/line/'","'full/"+name+"/'")
 s=rewrite(s,'full-line.json','full-'+name+'.json')
 s=rewrite(s,'assert.ok(events.at(-1).time>=(end-6)/20&&','assert.ok(events.at(-1).time>=tick0/20&&')
 s=rewrite(s,'assert.ok(total)','assert.ok(total);assert.ok(observed.some(u=>u.t>=(end-23)/20&&u.t<=(end-1)/20))')
 return rewrite(s,'close.map(e=>','close.slice(-5).map(e=>')
def replay(name,seed,save):
 assert (name,seed) in [('joint',2201),('joint',2203),('endpoint',2203),('endpoint',2204)]
 assert (p/f'speed-{name}-{seed}.json').exists()!=save
 m=J(p/'joint-freeze.json')
 assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==m['base']
 assert not sp.check_output(['git','diff','--name-only','HEAD'])
 assert sp.check_output(['node','-v'],text=True).strip()=='v24.13.0'
 patch=p.parent/('Joint.patch' if name=='joint' else 'roll/roll.patch')
 checksum=m['patch'] if name=='joint' else J(p/'full-endpoint.json')['changes'][0]['sha256']
 assert H(patch.read_bytes())==checksum
 with tempfile.TemporaryDirectory(prefix='foot-speed-') as tmp:
  wd=Path(tmp);env={**os.environ,'GIT_CEILING_DIRECTORIES':str(wd.parent)}
  with sp.Popen(['git','archive',m['base'],'--','src','tests','package.json'],stdout=sp.PIPE) as a:
   sp.run(['tar','-xf','-','-C',tmp],stdin=a.stdout,check=True)
  assert a.returncode==0
  sp.run(['git','apply','--whitespace=error-all',patch],cwd=tmp,check=True,env=env)
  for k,v in m['after'].items():
   assert H((wd/k).read_bytes())==(v if name=='joint' or 'perception/sight.ts' in k or 'tests/full-player.test.ts' in k else m['before'][k])
  (wd/'probe.mjs').write_text(render(name))
  sp.run(['node','--single-threaded','probe.mjs',str(seed),str(p),checksum]+(['--save'] if save else []),cwd=tmp,env=env,check=True,timeout=58)
 assert not wd.exists()
if __name__=='__main__':replay(sys.argv[1],int(sys.argv[2]),'--save' in sys.argv)

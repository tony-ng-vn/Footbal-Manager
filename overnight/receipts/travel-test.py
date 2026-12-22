"""Exercise the actual frozen archive, including refusal controls."""
from pathlib import Path
import os,json,hashlib,subprocess as sp,sys,zipfile,tempfile,io,copy,runpy
r=Path(__file__).resolve().parent
p=r.parent
b=(p/'Football verification.zip').read_bytes()
assert hashlib.sha256(b).hexdigest()=='ac489ba725519846dee0f75ba682f22f6432a55b434f8b0d40c2747a627df0c4'
tag=sys.argv[1];assert tag in ('engine','player','bad','stored')
out=r/('portability-'+tag+'-verified.json')
assert not out.exists()
with tempfile.TemporaryDirectory(prefix='football kit ') as tmp:
 assert Path.cwd() not in Path(tmp).resolve().parents
 with zipfile.ZipFile(io.BytesIO(b)) as z:
  assert not z.testzip() and all(Path(x).parent.as_posix()=='football-check' for x in z.namelist())
  z.extractall(tmp)
 d=Path(tmp)/'football-check'
 check=d/'check.py'
 cmd=[sys.executable,'-B',str(check)]+(['--player','--tests'] if tag=='player' else [])
 if tag=='bad':
  q=d/'Joint.patch';q.write_bytes(q.read_bytes()+b'\n')
 if tag=='stored':
  module=runpy.run_path(str(check))
  data=module['inputs']()
  rows=[json.loads(x) for x in (r/'portability-joint-short-1.jsonl').read_text().splitlines()]
  for seed in [83167,2201,2202,2203,2204,2205]:
   f=r/'full'/'joint'/str(seed)
   z=json.loads((f/'summary.json').read_text())
   z.update(seconds=5400,actors=22)
   rows.insert(-1,dict(stage='reference',result=dict(seconds=5400,seed=seed)))
   rows.insert(-1,dict(stage='candidate',result=z))
  rows[-1]['cases']=8
  def verify(rs):return module['check_results'](rs,data,'Joint.patch',True,False)
  result=dict(offlinedigest=verify(rows),simulated_cli=False)
  # This checks parsing on the six stored rows. No full matches are run here.
  rejected=[]
  for bad in ['missing','repeated','eventHash','score','finalHash','coachHash','badEnding']:
   altered=copy.deepcopy(rows)
   if bad=='missing':del altered[-2]
   elif bad=='repeated':altered.insert(-1,altered[-2])
   elif bad=='badEnding':altered[-1]={'status':'failed'}
   else:altered[-2]['result'][bad]=None
   try:verify(altered)
   except SystemExit:rejected.append(bad)
   else:raise AssertionError(bad)
  result['rejected']=rejected
 else:
  q=sp.run(cmd,text=True,capture_output=True,timeout=56)
  if tag=='bad':
   assert q.returncode!=0 and 'Changed input: Joint.patch' in q.stderr and not q.stdout
   result=dict(refused=q.stderr.strip())
  else:
   if q.returncode:raise ValueError([q.stderr[-900:],q.stdout[-490:]])
   records=[json.loads(x) for x in q.stdout.splitlines()]
   result=dict(result=records[-1],records=records)
   assert result['result']['status']=='verified'
   if tag=='player':
    tail=[x for x in q.stderr.splitlines() if x.startswith(('# ',chr(8505)+' '))][-13:]
    assert any('pass 224' in x for x in tail) and any('fail 0' in x for x in tail),tail
    result['tests']=tail
assert not Path(tmp).exists()
with out.open('x') as f:json.dump(dict(**result,extractedAndRemoved=True),f,indent=1)
print(tag,result.get('result',result),result.get('tests',''))

"""Offline regeneration under one short, serial, low-priority slot. No fetch or edits to inputs."""
from pathlib import Path
import hashlib,json,os,shutil,subprocess,sys,tempfile
out=Path(__file__).resolve().parent
diag=Path('research/phase1/feet/source-motion')
node=['node','--single-threaded','--import',str(out/'shared.mjs')]
def run(*cmd):
 p=subprocess.run(cmd,stdout=subprocess.PIPE,check=True,timeout=12)
 return p.stdout
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def check(one,two):
 assert digest(one)==digest(two),(one,two)
def saved(name,raw):
 expected=out/(name+'.json')
 assert raw==expected.read_bytes(),name
 print('identical',name,digest(expected))
def sample(script,*args):
 return run(*node,diag/(script+'.mjs'),*args)
def clip(folder,tag,ids):
 for s in ids:
  name=s+'.soccer-kick-ball.bvh'
  (folder/name).symlink_to(out/'cache'/name)
 sample('import',folder,*ids)
 run(sys.argv[2],'-B',diag/'fit.py',folder,*ids)
 for s in ids:
  for ext in ('.json','.fit.bin','.fit.json'):
   check(folder/(s+ext),out/'cache'/(s+ext))
 print('identical marker files, fits and packed reductions',*ids)
 saved('scale-a' if tag=='a' else tag,sample('captures',folder,*ids))
 saved('root-'+tag,sample('spikes',folder,*ids))
with tempfile.TemporaryDirectory(dir=out,prefix='repeat-') as tmp:
 folder=Path(tmp)
 task=sys.argv[1]
 if task=='capture':
  clip(folder,'a',['10_01','10_02','10_03','10_05'])
  clip(folder,'a6',['10_06'])
  clip(folder,'b1',['11_01'])
  saved('authored',sample('authored',folder))
  saved('published',sample('published',folder))
 elif task=='runner':
  groups=['dev','challenge','validation','fresh']
  saved('reference',sample('lab','baseline'))
  saved('clock',sample('lab','clock'))
  saved('blend',sample('blend',*groups))
  saved('bounds',sample('return',*groups))
  saved('verification',sample('return','verification'))
  for name in ('scale-a','a6','b1','bounds','verification','clock','authored'):
   (folder/(name+'.json')).symlink_to(out/(name+'.json'))
  run(sys.executable,'-B',diag/'tables.py',folder)
  for name in ('scales.csv','corridors.csv','returns.csv'):
   check(folder/name,out/name)
   print('identical',name,digest(folder/name))
 else:raise ValueError(task)
 print('OK',task)

from pathlib import Path
import os, subprocess, json, hashlib
O=Path(os.environ['O'])
run=Path(os.environ['L'])/'run.mjs'
env=os.environ.copy()
env.pop('TRANSFER_PACKAGE',None)
def read(*args):
    return subprocess.check_output(['node','--single-threaded',str(run),*args],env=env,text=True)
a=read()
b=read('inspect','-',str(O/'receipt-2201.json.gz'))
assert a==b
assert json.loads(a.splitlines()[0])['sha256']==hashlib.sha256((O/'receipt-2201.json.gz').read_bytes()).hexdigest()
print(a,end='')
print('Independent stock generation and offline receipt-only readout agree without the optional package override.')

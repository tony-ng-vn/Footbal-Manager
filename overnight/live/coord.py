import json,subprocess as sp,time
def call(*args): return sp.check_output(['git',*args]).decode().strip()
tip=call('ls-remote','origin','refs/heads/coordination').split()[0]
orders=call('ls-tree','-r','--name-only',tip,'orders').splitlines()
data=sp.check_output(['git','cat-file','--batch'],input=''.join(tip+':'+i+'\n' for i in orders).encode())
matches=[]
for path in orders:
 meta,data=data.split(b'\n',1)
 n=int(meta.split()[-1]); order=json.loads(data[:n]); data=data[n+1:]
 if set(order['to']) & {'live','all','broadcast','*'}: matches.append(path)
print(time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),tip,len(orders),'orders. Live or broadcast:',matches)

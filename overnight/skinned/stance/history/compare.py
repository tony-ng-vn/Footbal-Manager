from pathlib import Path
import sys,json
a,b=map(lambda f:json.loads(Path(f).read_bytes()),sys.argv[1:])
print('Runtime',a.pop('version'),b.pop('version'))
assert a.keys()==b.keys()
def compare(a,b,path):
    if a==b: return 0,0
    if isinstance(a,dict):
        assert a.keys()==b.keys(),path
        keys=a.keys()
    elif isinstance(a,list):
        assert len(a)==len(b),path
        keys=range(len(a))
    else:
        assert isinstance(a,(int,float)) and isinstance(b,(int,float)),(path,a,b)
        assert abs(a-b)<1e-9, (path,a,b)
        return 1,abs(a-b)
    differences=[compare(a[k],b[k],path+'/'+str(k)) for k in keys]
    return sum(n for n,v in differences),max(v for n,v in differences)
print('All non-runtime data matched. Numeric differences, maximum:',compare(a,b,''))

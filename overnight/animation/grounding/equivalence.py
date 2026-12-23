from pathlib import Path
import hashlib,json,os
G=Path(os.environ["G"])
def load(path):
 return json.loads((G/(path+".json")).read_text())
older=load("r3-byte")
new=load("r3-bit")
summary=[]
for a,b,c,d in zip(older,new,load('byte'),load('bit'),strict=True):
 assert a['report']['seed']==b['report']['seed']==c['seed']==d['seed']
 assert a['report'].pop('extraBytes')==c['bytes']==8800
 assert b['report'].pop('extraBytes')==d['bytes']==1100
 assert c['bitsHash']==d['bitsHash']
 assert a==b
 total=sum(r['samples'] for r in a['results'])
 summary.append(dict(seed=c['seed'],pairs=total,windows=len(a['results']),cueBits=c['exact'],byteDigest=c['bitsHash'],packedDigest=d['bitsHash'],reportsExceptExtraBytesEqual=True))
print(json.dumps(summary,indent=2))

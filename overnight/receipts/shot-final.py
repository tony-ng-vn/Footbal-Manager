"""Seal the offline map only from a checked record. Use --write once, otherwise verify."""
from pathlib import Path
import json,hashlib,sys
d=Path(__file__).resolve().parent
source=d/'pitch-3.json';result=d.parent/'Shot map.html'
record=d/'shot-map-seal.json'
sha=lambda s:hashlib.sha256(s).hexdigest()
def compile_page(raw):
 assert sha(raw)=='0760d15f214f26892ee795cf423c8671a09fd5298948df4ea32043624fa8748b'
 assert b'<' not in raw and b'>' not in raw
 obj=json.loads(raw)
 samples=[(seed,m,g) for b in obj['batches'] for seed in b['seeds'] for m,g in b['games'][seed].items()]
 assert len(samples)==len(set(a+b for a,b,g in samples))==100
 assert len(set(a for a,b,g in samples))==14
 assert set((a,m) for a,m,x in samples if not x['shots'])=={('9898104','111D'),('9898107','111D')}
 counts={k:sum(len(x[k]) for a,m,x in samples) for k in ('shots','other','entries')}
 counts['midfield']=sum(sum(x['middle']) for a,m,x in samples)
 assert counts==dict(shots=1018,entries=2606,other=7,midfield=66458)
 template=(d/'shot-page.html').read_bytes()
 assert template.count(b'__LEDGER__')==1
 content=template.replace(b'__LEDGER__',raw.strip())
 assert content.isascii()
 return content,counts
if __name__=='__main__':
 raw=source.read_bytes()
 for bad in [raw.replace(b'9898103',b'9898003'),raw.replace(b'"entries":',b'"wrongs":',1),raw[:-50],raw.replace(b'0.32,',b'0.33,',1)]:
  assert bad!=raw
  try:compile_page(bad)
  except AssertionError:pass
  else:raise RuntimeError("Changed map data accepted.")
 out,counts=compile_page(raw)
 q={k:sha((d/k).read_bytes()) for k in ['shot-map.py','entries.py','territory.py','shot-audit.mjs','shot-tests.js','shot-page.html','shot-map-plan.md','territory-plan.md','territory-figure.md','shot-ledger-3.json','territory-3.json','pitch-3.json','factor-report.json','values-result.json','values-confirm.json','reality.json']}
 receipt=dict(counts=counts,html=sha(out),bytes=len(out),rejectedMutations=4,inputs=q)
 if '--write' in sys.argv:
  assert not result.exists() and not record.exists()
  with result.open('xb') as f:f.write(out)
  with record.open('x') as f:json.dump(receipt,f,indent=2)
 assert result.read_bytes()==out and json.loads(record.read_bytes())==receipt
 print(counts,sha(out),len(out))

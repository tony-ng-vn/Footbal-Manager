from pathlib import Path
import json
folder=Path(__file__).parent
cases=[('prefix-dev.jsonl','node24-prefix-dev.jsonl'),('prefix-held-after.jsonl','node24-prefix-held.jsonl'),
 ('loss-after.jsonl','node24-loss.jsonl'),('../reference-after.jsonl','node24-ranges.jsonl'),
 ('../landing-after.txt','node24-landings.txt'),('../splits.jsonl','node24-splits.jsonl')]
for one,two in cases:
 a=(folder/one).read_bytes()
 b=(folder/two).read_bytes()
 assert a and b
 print(two,'identical bytes',a==b)
 if two.endswith('.jsonl'):
  assert len(a.splitlines())==len(b.splitlines())
  x,y=map(lambda text:[json.loads(s) for s in text.splitlines()],(a,b))
  print('equal rows',sum(r==s for r,s in zip(x,y)),len(x))
  if x!=y: print('changed fields',sorted({key for r,s in zip(x,y) for key in r if r[key]!=s.get(key)}))

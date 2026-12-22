from pathlib import Path
import hashlib, gzip, json
c=Path(__file__).resolve().parent
for part in ['ordinary-0','response-0']:
    name=part+'.jsonl.gz'
    a=(c/'fresh'/name).read_bytes()
    b=(c/'repeat'/name).read_bytes()
    assert a==b
    rows=[json.loads(line) for line in gzip.decompress(a).splitlines()]
    n=sum(1+len(q['arms'])*2 for r in rows for q in r['cases'].values())
    print(name,len(rows)//2,'draws',n,'trials, identical compressed bytes',hashlib.sha256(a).hexdigest())

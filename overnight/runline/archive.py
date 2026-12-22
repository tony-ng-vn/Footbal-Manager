"""Check and extract the archived event bytes only to our short cutoff."""
import hashlib,json,zipfile,pathlib
out=pathlib.Path(__file__).resolve().parent
ref={}
for row in (out.parent/'receipts'/'reference24.jsonl').read_text().splitlines():
 d=json.loads(row)
 if d.get('stage')=='reference' and d['result'].get('seconds')==5400:
  ref[d['result']['seed']]=d['result']['eventHash']
with zipfile.ZipFile(out.parents[1]/'Football-audit-fa0d8af'/'raw.zip') as z:
 for seed,seconds in [(83167,48),(2201,72)]:
  raw=z.read(f'runs/{seed}-base-events.json')
  assert hashlib.sha256(raw).hexdigest()==ref[seed]
  data=json.loads(raw)
  n=sum(e['time']<=seconds for e in data)
  # Read a prefix without re-serializing double values.
  parts=raw.split(b'},{"time":')
  assert len(parts)==len(data)
  prefix=b'},{"time":'.join(parts[:n])+b'}]'
  assert json.loads(prefix)==data[:n]
  claim=dict(source=ref[seed],count=n,seconds=seconds,prefix=hashlib.sha256(prefix).hexdigest())
  print(seed,claim)
  with (out/f'archive-{seed}.json').open('x') as f: json.dump(claim,f)

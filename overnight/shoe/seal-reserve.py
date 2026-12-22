import datetime,hashlib,json
from pathlib import Path
D=Path(__file__).resolve().parent
get=lambda p:hashlib.sha256((D/p).read_bytes()).hexdigest()
current={p:get(p) for p in ('freeze.json','RESERVE.md','reserve.mjs','final/fresh.json','final/transfer.json','final/middle.json')}
assert current['freeze.json']=='ac753db2b9eff6bef73e1767e78cd28c9f86954a640649ef7bf2c5aab3b88d4b'
assert not (D/'final/reserve.json').exists()
assert not any('reserve.mjs' in json.loads(line)['cmd'][-1] for line in (D/'compute.jsonl').read_text().splitlines())
with (D/'reserve-seal.json').open('x') as out:json.dump(dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),inputs=current),out,indent=2);out.write('\n')
print('Sealed',get('reserve-seal.json'))

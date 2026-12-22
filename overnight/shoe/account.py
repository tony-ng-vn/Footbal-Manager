"""Summarize admitted batches through the successful package check, excluding this bookkeeping call."""
from pathlib import Path
from datetime import datetime,timezone,timedelta
import collections,json,hashlib
S=Path(__file__).resolve().parent
data=(S/'compute.jsonl').read_bytes()
ledger=[json.loads(s) for s in data.splitlines()]
assert ledger[-1]['cmd'][-1]==str(S/'verify.sh') and ledger[-1]['exit']==0
for r in ledger:
    assert r['wall']<=36.1 and r['cpu']<40
    assert abs(r['charge']-max(r['cpu'],r['wall'])-.055)<.000002
end=datetime.fromisoformat(ledger[-1]['utc'])+timedelta(seconds=ledger[-1]['wall'])
start=datetime(2026,12,22,10,13,31,tzinfo=timezone.utc)
stats={'through':'successful verify.sh, excludes this summary and subsequent documentation sealing',
    'start':start.isoformat(),'end':end.isoformat(),'wallSeconds':(end-start).total_seconds(),
    'batches':len(ledger),'codes':collections.Counter(x['exit'] for x in ledger),
    'cpuSeconds':round(sum(v['cpu'] for v in ledger),6),'chargedSeconds':round(sum(v['charge'] for v in ledger),6),
    'maxBatchCpuSeconds':max(v['cpu'] for v in ledger),'maxBatchElapsedSeconds':max(v['wall'] for v in ledger),
    'nonzeroLedgerLines':[n for n,v in enumerate(ledger,1) if v['exit']],
    'frozenLedgerSha256':hashlib.sha256(data).hexdigest()}
assert stats['chargedSeconds']<151 and stats['wallSeconds']<6300
for name,payload in [('compute-through-verification.jsonl',data),('account.json',(json.dumps(stats,indent=2)+'\n').encode())]:
    with (S/name).open('xb') as f:f.write(payload)
print(json.dumps(stats))

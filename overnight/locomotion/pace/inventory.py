import json,subprocess,pathlib,hashlib,re
d=pathlib.Path(__file__).parent
def read(*args):return subprocess.check_output(["git",*args]).decode().strip()
rev=read("ls-remote","origin","refs/heads/coordination").split()[0]
assert rev==read("rev-parse","origin/coordination")
orders={}
for path in read("ls-tree","-r","--name-only",rev).splitlines():
 if path.startswith("orders/") or "/physics/" in path:
  it=json.loads(read("show",rev+":"+path))
  if path.startswith("orders/") and "physics" in it['to']:orders[path.split('/')[1][:-5]]={'order':it["text"][:100],"state":"open"}
  if "/physics/" in path:orders[path.split('/')[1]].update(state=it['status'],last=path)
assert all(o["state"]=="done" for o in orders.values())
print(rev,len(orders),'physics orders done')
ledger=json.loads((pathlib.Path(read('rev-parse','--git-common-dir'))/'football-research/holdouts.json').read_text())
assert all(i['end']<=9852000 or i['first']>=9853000 for i in ledger)
sources=list(pathlib.Path("research/phase1/locomotion").glob('*.*'))+[pathlib.Path("src/small-match/movement.ts")]
sources+=list(d.parent.glob('*.*'))
sig={str(s):hashlib.sha256(s.read_bytes()).hexdigest() for s in sources}
assert sig[str(d.parent/'locomotion.patch')]=='8abce11d7788a650d5e5ec663d493c8319d74c9296ac6810ed9b54eb258b2e6d'
print('pinned source',sig['src/small-match/movement.ts'])
(d/'inventory.json').open('x').write(json.dumps(dict(base=read('rev-parse','HEAD'),coordination=rev,orders=orders,prior=sig),indent=2)+'\n')

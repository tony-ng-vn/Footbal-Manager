"""Read the independently saved originals and issue a small, portable reference manifest."""
import gzip, hashlib, json, os, pathlib, subprocess, zipfile
P=pathlib.Path
d=P(os.environ['E'])
r=d/'receipts'
out=P(os.environ['O'])
sha=lambda b:hashlib.sha256(b).hexdigest()
def read(file):
    return json.loads(file.read_bytes())
selections=read(r/'sequence-reference.json')
old={a['result']['seed']:a['result'] for a in map(json.loads,(r/'reference24.jsonl').read_text().splitlines()) if a.get('stage')=='reference' and a['result']['seconds']==5400}
refs=[]
with zipfile.ZipFile(d.parent/'Football-audit-fa0d8af'/'raw.zip') as z:
    for sample in selections:
        n=sample['seed']
        key='runs/'+str(n)+'-base-'
        raw=z.read(key+'events.json')
        full=json.loads(z.read(key+'summary.json'))
        assert full['eventHash']==sha(raw)==old[n]['eventHash']
        events=json.loads(raw)
        assert len(events)==full['events']
        short=[e for e in events if e['time']<=300+1e-9]
        cue=(r/f'run-cues{n}.json.gz').read_bytes()
        assert sha(cue)==read(r/f'run-sim{n}.json')['sha256']
        cue=json.loads(gzip.decompress(cue))
        assert cue['digest']==read(r/f'arrival-sim{n}.json')['audit']['match']['prefix']
        prefix=next(a for a in selections if a['seed']==n)
        entry=dict(seed=n,full=sha(raw),events=short,hash300=cue['digest'],hash15=prefix['shortHash'],
           rows=prefix['rows'],routes=[a for a in cue['reads'] if a['time']<=34])
        refs.append(entry)
episode=read(r/'space-episode.json')
w=next(v for v in read(d/'validation'/'witnesses.json') if v['seed']==2201)['receptions']['first']
assert w['pass']['time']==episode['release']
print('Original reference',w['pass'],w['receive'])
doc=dict(refs=refs,episode=episode)
script="""
const fs=require('node:fs'), crypto=require('node:crypto'), assert=require('node:assert/strict')
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex')
const doc=JSON.parse(fs.readFileSync(0))
const pins=[]
for(const {seed,full,events,hash15,hash300,rows,routes} of doc.refs){
  const prefix=seconds=>events.filter(e=>e.time<=seconds+1e-9)
  assert.equal(hash(prefix(15)),hash15)
  assert.equal(hash(events),hash300)
  const pin={seed,full,hash15,hash34:hash(prefix(34)),hash300,selections:hash(rows),passCount:rows.length}
  pins.push(pin)
  console.log(seed,prefix(15).length,prefix(34).length,events.length,rows.length,routes.length,pin.hash34)
}
fs.writeFileSync(process.env.O+'/original.json.gz',require('node:zlib').gzipSync(JSON.stringify(doc)),{flag:'wx'})
fs.writeFileSync(process.env.L+'/references.json',JSON.stringify(pins,null,2)+'\\n',{flag:'wx'})
"""
subprocess.run(['node','--single-threaded','-e',script],input=json.dumps(doc).encode(),check=True)

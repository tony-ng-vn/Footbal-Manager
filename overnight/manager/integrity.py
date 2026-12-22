"""Exercise portability and edits on copies only. Run through run.sh."""
from html.parser import HTMLParser
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import json, subprocess
d = Path(__file__).parent.resolve()
name = 'One instruction.html'
page = (d/name).read_bytes()
report = json.loads((d/'evidence.json').read_bytes())
assert sha256(page).hexdigest()==report['html']
assert report['samples']==481 and report['seconds']==24
class Inspect(HTMLParser):
    def __init__(self):
        super().__init__(); self.tags=[]; self.ids=set(); self.network=[]
    def handle_starttag(self,k,attrs):
        for attribute,v in attrs:
            if attribute=='id':
                assert v not in self.ids
                self.ids.add(v)
            if attribute in ('href','src','srcset','action','poster'):
                self.network.append((k,attribute,v))
        if k not in {'meta','input','br'}: self.tags.append(k)
    def handle_endtag(self,k):
        assert self.tags.pop()==k
check=Inspect()
check.feed(page.decode('ascii'))
check.close()
assert not check.tags and not check.network
data=json.loads(page.split(b'<script id="recording" type="application/json">')[1].split(b'</script>')[0])
summary=[]
for i,(c,e) in enumerate(zip(data, report['cases'],strict=True)):
    ids={p['id']:p['name'] for p in c['roster']}
    assert len(ids)==22 and c['hz']==20 and c['rate']==120
    t=c['first']['intent']
    q=t-c['start']
    a,b=[side['views'][q] for side in c['sides']]
    selfIndex=next(k for k,p in enumerate(c['roster']) if p['id']==c['actor'])
    def countTracks(view):
        tracks=view['tracks']
        assert len(tracks)==22 and tracks[selfIndex] is None
        others=[p for k,p in enumerate(tracks) if k!=selfIndex]
        totals = dict(fresh=sum(bool(v and v[2]==0) for v in others),
                      memory=sum(bool(v and v[2]>0) for v in others),absent=others.count(None))
        assert sum(totals.values())==21
        return totals
    assert all(a[k]==b[k] for k in ['tracks','self','ball','gaze'])
    sides=[]
    for j,side in enumerate(c['sides']):
        counts=[countTracks(v) for v in side['views']]
        for key in ('fresh','memory','absent'):
            assert sum(v[key] for v in counts)==e['checks'][j][key]
        events=side['events']
        assert all(x['time']<=y['time'] for x,y in zip(events,events[1:]))
        first=[x for x in events if x.get('decisionTick',-1)>=t and x['kind'] in ('strike','touch')][:2]
        assert first==e['branches'][j]['contacts']
        chosen=side['views'][q]
        sides.append(dict(player=ids[c['actor']],request=chosen['action'],receiver=ids.get(chosen.get('receiver')),
          sightingAge=chosen.get('seen'),changesDuringClip=[v for v in e['branches'][j]['changes'] if c['start']<=v['tick']<=c['end']],
          contacts=[dict(who=ids[x['player']],kind=x['kind'],time=x['time'],decision=x['decisionTick'],
                         elapsedPhysicsSteps=(x['time']-x['decisionTick']/20)*120) for x in first]))
    assert not any(s['changesDuringClip'] for s in sides)
    summary.append(dict(seed=c['seed'],field=c['key'],tick=t,nearest=ids[c['nearest']['id']],
      allSightingsEqual=True,otherPlayers=countTracks(a),sides=sides))
with TemporaryDirectory(prefix='portable copy ',dir=d) as tmp:
    tmp=Path(tmp)
    for fn in [name,'self-check.mjs','evidence.json']:
        (tmp/fn).write_bytes((d/fn).read_bytes())
    def user_check():
        return subprocess.run(['node','--single-threaded','self-check.mjs'],cwd=tmp,capture_output=True)
    good=user_check()
    assert good.returncode==0,good.stderr[:500]
    assert good.stdout==(d/'self-check.json').read_bytes()
    tampered=page.replace(b'home-10',b'home-12',1)
    assert sum(x!=y for x,y in zip(tampered,page,strict=True))==1
    (tmp/name).write_bytes(tampered)
    edited=user_check()
    assert edited.returncode!=0 and b'edited HTML' in edited.stderr
    (tmp/name).write_bytes(page)
    report['cases'][0]['actor']='away-8'
    (tmp/'evidence.json').write_text(json.dumps(report))
    wrong=user_check()
    assert wrong.returncode!=0 and b'home-10' in wrong.stderr and b'away-8' in wrong.stderr
print(json.dumps(dict(isolatedCheckMatches=True,rejectedHtmlEdit=True,rejectedWrongManifestActor=True,
                      networkTags=check.network,uniqueStaticIds=len(check.ids),balancedTags=True,cases=summary),indent=2))

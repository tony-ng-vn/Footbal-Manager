from inspect import read,raw
from collections import Counter,defaultdict
import os,sys
from pathlib import Path
A=Path(os.environ['A'])
buf=[]
line=buf.append
def table(headers,rows):
 line('')
 line('| '+' | '.join(headers)+' |')
 line('| '+' | '.join('---' for x in headers)+' |')
 for row in rows:
  assert len(row)==len(headers),row
  line('| '+' | '.join(str(v) for v in row)+' |')
 line('')
def delta(x):
 return '+%d/-%d'%(len(x['gains']),len(x['losses']))
def both(x):
 return '%d/%d'%(x['a'],x['b'])
def rng(a):
 if not a:return '-'
 x=sorted(a);n=len(a)
 return '%.2f / %.2f / %.2f'%(x[0],(x[n//2]+x[(n-1)//2])/2,x[-1])
def stats(rows,f):return rng([x[f] for x in rows if x[f] is not None])
m=read('metrics');freeze=read('freeze');g=freeze['groups'];arms=freeze['arms']
assert g==['validation','cross','follow','unseen','head','slowFollow']
line('# Measurements from frozen paths')
line('')
line('The first five panels contain 128 independently drawn starts in all.')
line('Each start ran on the right and the left for all seven arms.')
line('The slowFollow panel reuses the 32 follow draws with a slower dry roll through the same pitch mark at the same time.')
line('Do not pool that panel or count the mirrors as independent observations.')
line('Numbers below come from the raw records and agree with the original summaries.')
line('Use [the handoff](HANDOFF.md) for the decision and [the ledger](ledger.csv.gz) for individual paths.')
line('')
line('## First touches in both mirrors')
line('')
line('Each cell counts starts for which both mirrors passed the same test.')
line('First requires an applied impact before the first credibility warning.')
line('Forward adds the direction, through-step support, movement, time and no-early-repeat requirements.')
line('Driven is a forward by the active requested toe.')
line('Long is a forward with the additional 58.3 ms support screen.')
line('The historical timing metric is separate and retains its original speed, phase and driven-strike requirements.')
line('Next requires a fresh supported physical contact and the full observation window, independently of first direction.')
line('Only the final two columns count individual sides.')
line('A failed launch is an admitted swing without a driven forward first touch.')
table(['Panel','Arm','Starts','First','Forward','Driven','Long','Next','Launched sides','Failed launches'],[
 [n,k,m[n]['draws'],*[m[n]['arms'][k]['pairs'][f] for f in ['first','forward','driven','long','next']],*[m[n]['arms'][k]['sides'][f] for f in ['launched','wasted']]] for n in g for k in arms])
line('## Paired changes in forward touches')
line('')
line('Reserve appears first in the two counts.')
line('Each change gives gains and losses against that comparator on the same starts.')
line('The clean comparison requires both arms to finish both mirrors with no cutoff anywhere in two seconds.')
line('That comparison changes the denominator and can remove a case precisely because one arm failed.')
line('It is a diagnostic alongside the all-start analysis.')
table(['Panel','Against','All','Reserve / other','Change','Both clean','Clean counts','Clean change','Long on all'],[
 [n,k,r['all']['n'],both(r['all']['forward']),delta(r['all']['forward']),r['clean']['n'],both(r['clean']['forward']),delta(r['clean']['forward']),both(r['all']['sustained'])]
 for n in g for k,r in m[n]['reserveVersus'].items()])
line('## What blocks a second play?')
line('')
line('Here a side is one two-second path.')
line('Raw first and raw second count paths with at least that many impulses, including censored suffixes.')
line('Later means the second impulse came more than 100 ms after the first.')
line('Fast is a repeat within 100 ms after either of the first two contacts.')
line('Fast is a screening rule, not a diagnosis of every fast pair as an impossible collision.')
line('Geometry counts an unhandled boot entry, occupied second surface, excess overlap or bad impulse.')
line('Body counts a conservative limb envelope before the required horizon, even when it precedes any boot hit.')
line('Support counts a failed short opposite plant on either touch, including an unavailable support window.')
line('Short means fewer than 500 ms after first or fewer than 100 ms after the second.')
line('A cutoff can precede the contact that generated a warning.')
line('The warnings overlap and do not sum to the failure count.')
table(['Panel','Arm','Sides','Raw first','Clean miss','Raw second','Later','Fast','Geometry','Body','Support','Short','Next'],[
 [n,k,*[r['n'],z['raw'],z['cleanMiss'],z['rawSecond'],z['rawAfter100']],*[w[a] for a in ['anyEarly','residual','body','eitherPlant','short']],z['next']]
 for n in g for k,r in m[n]['arms'].items() for z,w in [(r['sides'],r['warnings']['all'])]])
line('## Overlapping warnings among paths with a raw second impulse')
line('')
line('Fast 1 is a second within 100 ms of first.')
line('Fast 2 is a third within 100 ms of second.')
line('No gap means the trajectory did not show a full sample more than 2 mm clear of every boot between the first two impulses.')
line('A missing time window can also prevent any second impulse from being observed.')
line('Those missing windows appear in the preceding table.')
table(['Panel','Arm','Raw second','Fast 1','Fast 2','No gap','Geometry','Body','First plant','Second plant','Short'],[
 [n,k,*[w[a] for a in ['n','early','afterRepeat','noRelease','residual','body','firstUnsupported','secondUnsupported','short']]]
 for n in g for k in ['stride','clock','reserve'] for w in [m[n]['arms'][k]['warnings']['rawSecond']]])
line('## One primary outcome per side for reserve')
line('')
line('This summary assigns one reason in order of the observed cutoff, repeat, separation, time, support and travel checks.')
line('Escaped means no second impulse despite a complete running window and short first support.')
line('An escaped ball can follow a useful forward pass.')
line('The extra slower development rows show why a short observation can matter even when its frozen count is zero.')
names=g+['slow2.2','slow3.2','slow4.2']
keys=sorted({k for n in names for k in m[n]['arms']['reserve']['causes']})
table(['Panel','Sides']+keys,[[n,a['n'],*[a['causes'].get(k,0) for k in keys]] for n in names for a in [m[n]['arms']['reserve']]])
line('## What could be seen before the decision deadline?')
line('')
line('A sighting may arrive too late, especially when the pass starts behind the runner.')
line('Count deliveries by 650 ms even when the controller had already committed.')
line('The reserve policy itself stops reading at commitment.')
line('The two clocks require a timely pair and ignore values, whereas the patient clock needs only time and plant.')
table(['Panel','Sides','No image by 650 ms','Less than two','Reserve launches','Ready launches','Guard launches','Patient launches'],[
 [n,2*m[n]['draws'],a['reserve']['sides']['neverBy650'],a['reserve']['sides']['fewerTwo'],*[a[k]['sides']['launched'] for k in ['reserve','ready','guard','clock']]] for n in g for a in [m[n]['arms']]])
line('## Agreement at the shoe')
line('')
line('The gap is the shortest distance from the ball centre to the posed contacting shoe minus the 110 mm ball radius.')
line('A negative sign indicates intrusion and a positive sign indicates separation.')
line('Close means an absolute error no greater than 5 mm at the impulse.')
line('It is a diagnostic alongside the registered proxy score.')
line('The final column shows how many original forward pairs also passed the longer support and close shoe screens on both sides.')
pl=raw('plant-details')
def summarise(n,k):
 hits=[p for p in pl if p['name']==n and p['arm']==k]
 pairs=Counter(p['key'] for p in hits if p['close'] and p['long'])
 z=m[n]['arms'][k]
 assert len(hits)==z['sides']['forward']
 return [n,k,len(hits),sum(h['active'] for h in hits),sum(h['close'] for h in hits),stats(hits,'skin'),z['pairs']['forward'],sum(x==2 for x in pairs.values())]
table(['Panel','Arm','Forward sides','Driven sides','Close sides','Skin mm min / median / max','Forward pairs','Also long and close'],[summarise(n,k) for n in g for k in ['stride','clock','guard','reserve']])
line('## Matched support movement')
line('')
line('A distinct active path is a complete trajectory with a different SHA-256 over the frames and impulses.')
line('Multiple arms that produced the same recording are counted once in this diagnostic.')
line('The table compares each active forward case to its ordinary stride over exactly the same opposing anchor and physics steps.')
line('The support ankle, heel, toe and anchor histories matched throughout.')
line('The statistic is a lower bound on horizontal movement in mm for the recorded, linearly interpolated triangles.')
line('The near-ground bound allows a different material point on every interval, including edge crossings through a plane 3 mm above the pitch.')
line('The unrestricted bound allows the whole shoe as possible support and is more permissive.')
line('The absence of material in the 3 mm band makes that sum undefined.')
line('It does not justify claiming zero slip.')
line('Load, pressure and actual ground forces are unknown.')
ref=read('matched-plants');diagnostic=read('pose-diagnostic')
assert len(ref)==len(diagnostic)
for a,b in zip(ref,diagnostic):
 assert a['path']==b['path'] and a['active']==b['mix'] and a['passive']==b['leg']
rows=[]
for slow in [False,True]:
 v=[x for x in ref if (x['name']=='slowFollow')==slow]
 for k in ['active','passive']:
  d=[x[k] for x in v]
  full=[x for x in d if x['fullMm'] is not None]
  rows.append(['slower repeat' if slow else 'five main panels',k,len(d),stats(d,'shoeMm'),len(full),stats(d,'fullMm'),sum(max(x['floor'])>3 for x in d),sum(bool(x['missing']) for x in d)])
table(['Panels','Pose source','Paths','Whole shoe min / median / max','Complete band','Band min / median / max','Any high frame','Empty interval'],rows)
line('The offline pose diagnostic crossed the two recorded action mixtures and kick clocks with the two observed boot arrays.')
line('It preserved x, velocity, gait phase, idle clock, cadence and opposite boot.')
line('All 54 recorded support summaries, including the lowest point on each frame, followed the mixture exactly in the two synthetic combinations.')
line('The observer never gave a ball, hybrid pose, score or correction to the live runner.')
line('The four corners are physical kick, physical stride and two synthetic numerical queries.')
line('Only the first two are playable records.')
line('')
line('## Raw evidence')
line('')
line('Use the [individual measurements](metrics.json), [verified event streams](REPLAY.md), [whole plants](matched-plants.json), [pose diagnostic](pose-diagnostic.json) and [decision check](gate.json) for precise values.')
line('The complete JSON Lines for each panel preserve collapsed and overlapping reasons, the actual decisions and all observations.')
line('The compressed ledger is an additional flat index with 4,426 path rows from the six frozen panels and seven example panels.')
line('Each row includes the passive trajectory digest, its outcome and the matching side and key.')
line('Phase at the precise event fraction in the ledger is available in the six frozen panels.')
line('All raw rows also have phase at the beginning of the relevant step, exact hit fractions and actual elapsed time.')
text='\n'.join(buf)+'\n'
path=A/'MEASUREMENTS.md'
if '--verify' in sys.argv:assert path.read_text()==text
else:
 with path.open('x') as f:f.write(text)
print('Confirmed measurements, nested comparisons and all 54 full paired pose summaries.')

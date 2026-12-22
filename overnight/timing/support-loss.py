"""Describe all final sustained losses, with no threshold changes."""
from summary_counts import read, stat
import json
rows=read('final')
lost=[r for r in rows if r['fixed']['sustained'] and not r['chosen']['sustained']]
def span(r,arm): return r[arm]['support']['rig']['spanMm']
def drift(r,arm): return r[arm]['support']['span50']['maxMm']
def shift(r):return 1000*(r['chosen']['first']['time']-r['fixed']['first']['time'])
for r in lost:
 assert r['chosen']['credit'] and r['fixed']['credit']
 assert r['chosen']['exit']['tick']-r['fixed']['exit']['tick']==1
 assert r['chosen']['support']['anchor']==r['fixed']['support']['anchor']
assert not any(r['chosen']['sustained'] and not r['fixed']['sustained'] for r in rows)
out=dict(losses=len(lost),gains=0,timingShiftMs=stat([shift(r) for r in lost]),
 fixedSpanMm=stat([span(r,'fixed') for r in lost]),chosenSpanMm=stat([span(r,'chosen') for r in lost]),
 fixedDriftMm=stat([drift(r,'fixed') for r in lost]),chosenDriftMm=stat([drift(r,'chosen') for r in lost]),
 rows=[dict(key=r['key'],side=r['side'],laterByMs=shift(r),anchor=r['chosen']['support']['anchor'],
  fixedSpanMm=span(r,'fixed'),chosenSpanMm=span(r,'chosen')) for r in lost])
print(json.dumps(out,indent=2))

import pathlib, json
p=pathlib.Path(__file__).parent
get=lambda f:json.loads((p/(f+'.json')).read_text())
def total():
    t=[l.split() for l in (p/'usage.tsv').read_text().splitlines()]
    print('CPU',sum(float(l[2])+float(l[3]) for l in t),'max MB',max(float(l[4]) for l in t)/1e6)
total()
variants={a['model']:a for a in get('dense')}
s={a['model']:a for a in get('selected')}
for i,prefix in enumerate(['stock','r9']):
    rows=[variants[v]['rows'][i] for v in ('stock','r9','review')]+[s[v]['rows'][i] for v in ['review','minimal']]
    diag=rows[i]
    print(prefix,list(diag))
    for r in rows: print(r['hash'][:8], r['episodes']['window'],r['episodes']['all']['distinct'],r['episodes']['continuousClear'])
    print(diag['window'])
    print({k:v for k,v in diag['summary'].items() if k in ('maxSlowMs','maxDuelMs','peakMismatch','strikes','rebound','peakSpeed','peakSpin','spinReversals','zReversals','excess','maxImpulseError','maxAngularError','falseSingle','freshGap','clearance','maxBalance','maxFreeBalance')})

from pathlib import Path
import json,sys
for arg in sys.argv[1:]:
    report=json.loads((Path(__file__).parent/(arg+'.json')).read_text())
    print(arg)
    for r in report['rows']:
        c=r['case']
        def line(arm):
            a=r[arm]
            k=a.get('score',{})
            e=a['episodes']
            hit=e[0]['start'] if e else 0
            spans=','.join('%s.%d'%(x['parts'][0][0],2*(x['start']-hit)) for x in e[:5])
            cmd=a['command']
            num=lambda i:round(i,1) if i is not None else '-'
            mark='' if a['fall_ms']==None else f"F{a['fall_ms']}"
            return f"{' '.join([arm[:3],str(round(a['slip_mm'],1)),mark,spans])}"+('' if not k or not cmd else f" t{2*(cmd['start']-hit)} min{num(k.get('closest_mm'))}@{2*(k.get('closest',hit)-hit)} {k.get('failed',k['status'])} v{num(k.get('boot_along_mps'))} Ns{num(k.get('extra_along_Ns'))} out{num(k.get('heading_deg'))} N{num(k.get('plant_N'))}")
        print(c['seed'] or (c['speed'],c['angle'],c['sign']),*[line(a) for a in ('passive','primary','contrary')])
    for a in ('primary','contrary'):
        print(a,report['paired'][a]['passive'])

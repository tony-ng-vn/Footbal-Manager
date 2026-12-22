import json,sys
from pathlib import Path
o=Path(__file__).parent
def dump(label,result):
    a=result['a']
    print(label,result['n'],'cuts')
    print('  mechanical',a['stops'])
    for e in a['events']:
        print(' ',round(1000*e['t'],10),', '.join('%s g%.5g u%.5g J%.7g R%.7g out%.5g v%.6g/%.6g'%(c['who'],1e6*c['gap'],c['u'],c['jn'],c['R']['x'],c['out'],c['delivered']['x'],c['delivered']['y']) for c in e['list']))
    for w in a['loads'][-3:]:
        print('  pressure',w['t']*1e3,w['h']*1e3,[(c['who'],1e6*c['gap'],c['jn'],c['work']) for c in w['list']])
    print('  last',a.get('last',[])[:2],a['a'].get('fault'),a['a'].get('frames'))
for tag in sys.argv[1:]:
 for case,names in [('one',['one-ulp','inner-pressure','locked','catch']),('two-ideal',['mm-0.100000']),('two',['mm-0.100000']),('record',['9871301/1/weak/false-47','post-9873724'])]:
    f=o/(tag+'-'+case+'.json')
    if not f.exists(): continue
    for row in json.loads(f.read_text()):
        if row['name'] in names:
            for trial in row['trials'][:(2 if row['name']=='post-9873724' else 1)]:
                if 'a' in trial: dump(tag+' '+case+' '+row['name'],trial)

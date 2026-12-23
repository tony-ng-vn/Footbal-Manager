import json,sys
d=json.load(open(sys.argv[1]))
print(d['mode'],d['group'],d['n'],d['repeats'],d['vsStride'],d['vsPlant'],'mirrored',d['mirrored'])
for key in ['stride','plant','candidate']:
 print(key,{k:round(v,4) for k,v in d[key].items()})
for r in d['rows']:
 if r['input']['side']=='Left' and r['name']!='reference' or d['group']!='dev':continue
 m=r['candidate'];rig=m['rig'] or {}
 print(r['name'],r['input']['side'][0],m.get('part','-'),round(m['exitBrake'],1),m['brakeStep'],round(m['exitDv'],2),m['rejoin'],round(m['rejoinDv'] or 0,3),[rig.get('through'),rig.get('sustained')],m['reasons'])
 if r['name']=='reference': print(m['rig'],m['contacts'])

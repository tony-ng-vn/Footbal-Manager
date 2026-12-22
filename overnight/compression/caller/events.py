import sys,json,math,itertools
from pathlib import Path
O=Path(__file__).parent
def read(n):return json.loads((O/(n+'.json')).read_text())
for h in ['stock','r9']:
 for mode in ['reference','solver','caller','both']:
  r=read('dev-'+h+'-'+mode);s=r['summary'];g=r['groups'];a=s['all'];p=s['peak']
  by_step=[(step,len(list(records))) for step,records in itertools.groupby(g,lambda g:g['step'])]
  print(h,mode,a['raw'],a['instants'],a['onsets'],a['passiveRepeats100ms'],a['sustained'],p['raw'],p['onsets'],p['sustained'],s['zeroPassive'],max(by_step,key=lambda t:t[1]),round(s['dK'],6))
  if mode!='both':continue
  print('step frac dt-us ball-vx vy vz spin-z player trigger gap-um initial-gap-um pre-normal m/s post-n Jn-Ns root-error-us cause')
  last=0
  for row in g:
   for c in row['loads']:
    x,y,z=row['b']['velocity'].values()
    if row['step']>1161 and row['step']<1173: continue
    print(row['step'],round(row['u'],11),round((row['t']-last)*1e6,7),*[round(d,6) for d in [x,y,z,row['b']['spin']['z']]],c['id'],str(c['trigger'])[0],*[round(d,7) for d in (c['gap']*1e6,c.get('event',{}).get('initialGap',0)*1e6,c['u0'],c['u1'],c['Jn'],1e6*c.get('event',{}).get('dt',0))],c['cause'])
    last=row['t']

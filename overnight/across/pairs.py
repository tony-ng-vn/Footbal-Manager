import sys
from inspect import read
for name in sys.argv[1:]:
 s=read(name);t=s['totals']
 print(name,s['draws'],'paired first forward driven sustained next. Sides launched failures raw seconds cutoffs. Paired gains losses of reserve vs arm on forward and next')
 for arm,d in t.items():
  comp=s['deltas'].get('reserve-'+arm,{})
  print(arm,*(s['pairs'][arm][k] for k in ['first','forward','driven','sustained','next']),'|',*(d[k] for k in ['launched','failedLaunch','raw','later','invalid']),'|',*(x+':'+','.join(comp[x][k]) for x in ['forward','next'] for k in ['gains','losses'] if x in comp))
 print('reserve',t['reserve']['causes'],t['reserve']['warnings'])

from inspect import raw,read
summed=0
def check(old,new):
 global summed
 a=raw(old); b=raw(new)
 assert len(a)==len(b)
 keys=[arm for arm in a[0]['results'] if arm in b[0]['results']]
 for x,y in zip(a,b):
  assert x['key']==y['key'] and x['side']==y['side'] and x['input']==y['input']
  for arm in keys:
   assert x['results'][arm]==y['results'][arm],(old,new,x['key'],arm)
   summed+=1
 print(old,new,len(a),keys)
check('round1','round10-axis')
for t in ['axis','development','parallel','slant']:
 for r in ([3,5] if t=='axis' else [3,4,5]):
  check('round%d-%s'%(r,t),'round10-'+t)
 if t!='axis':check('round3-'+t,'round4-'+t);check('round4-'+t,'round5-'+t)
print('Exact common measurements, decisions, trajectories (digest) and sensor histories across rounds',summed)
for arms in [('round10-axis',),('round10-development','round10-parallel','round10-slant')]:
 print(arms)
 data=list(map(read,arms))
 for arm in data[0]['pairs']:
  print(arm, {f:sum(a['pairs'][arm][f] for a in data) for f in ('forward','driven','next')},{f:sum(a['totals'][arm][f] for a in data) for f in ('launched','failedLaunch')})
  if arm!='reserve':
   print('reserve vs',arm, {f:[x for a in data for x in a['deltas']['reserve-'+arm]['forward'][f]] for f in ('gains','losses')})

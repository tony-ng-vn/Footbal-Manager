import json,sys
r=json.load(open(sys.argv[1]))
print('yaw',r['yaw'],'sameChoice',r['sameAtChoice'],'reverseSeeks',r['reverseSeeks'])
for s in r['checks']:
 print('contacts',s['contacts'],'min max',s['minGapM'],s['maxGapM'],'misses',s['misses'])
 for v in s['featured']:
  print('time {time:.5f} height {cameraM:.3f} separation {separation:.1f}px clear rays {foreground}/9'.format(**v),'gap',v.get('gapM'),'ball xy', [round(x,1) for x in v['ballXY']])
 print('all >5mm',[(round(v['time'],5),v['id'],round(1000*v['gapM'],1)) for v in s['visible'] if abs(v.get('gapM',0))>.005])
 print('time ties',[(v['time'],v['active'],v['tick']) for v in s['visible'] if v['active']!=v['tick']])
 print('partly hidden',[(round(v['time'],5),v.get('id'),v['foreground']) for v in s['visible'] if v.get('foreground',9)<9])

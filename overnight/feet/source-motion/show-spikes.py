import json,sys
for v in json.load(open(sys.argv[1])):
 if v.get('incomplete'):print('Incomplete',v['id']);continue
 show=lambda xs:[round(a,2) for a in xs]
 print(v['id'],'dmm',round(v['maxErrorMm'],6),'peak',v['sourcePeakOriginal'],v['sourcePeakOffset'], 'parts',show(v['segment'].values()),'before after nextB otherB mm tipD',show(v[k] for k in ['before','after','next','opposite','peakNeighbourResidualMm','tipDifferenceMm']))
 for key in ('native','direct','relative','rigidLever','binomial'):
  print(key,show(a['brake'] for a in v[key]),end=' ')
 print('post',show(v['postCorridor']),'tilt',show(v['axisTilt']))

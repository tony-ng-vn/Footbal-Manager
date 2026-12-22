import json,math,hashlib,pathlib
p=pathlib.Path(__file__).parent
def read(x):return json.loads((p/(x+'.json')).read_text())
def save(x,data):(p/(x+'.json')).write_text(json.dumps(data,indent=2)+'\n')
def compact(a):return [round(x,7) if type(x)==float else x for x in a]
results={}
rows=[]
chosen=read('chosen-dev')[0]
original=read('height')
assert [v['model'] for v in original]==['stock','height','r9']
for model in ['stock','r9','chosen']:
 a=next(b for b in original+[chosen] if b['model']==model)
 for i,r in enumerate(a['rows']):
  tr=r['summary']; e=r['episodes'];w=r['window']
  if model=='chosen':
   assert r['input']==original[0]['rows'][i]['input']
   assert r['hash']==original[0]['rows'][i]['hash']
   assert r['sampleHash']==original[0]['rows'][i]['sampleHash']
  vals=dict(prefix=r['prefix'],model=model,start=r['input'],observed=r['hash'],samples=r['sampleHash'],earliest=tr['first'],peakAt=tr['peak']['start'],final=tr['last'],
   raw=tr['impulses'],instants=tr['groups'],episodes=e['all']['distinct'],keptOnly=e['all']['strictRetained'],peak=w['raw'],peakOnsets=w['distinct'],peakTimes=w['instants'],
   discarded=w['byCause']['discarded'],sustained=w['byCause']['sustained'],peakNs=w['sumNs'],peakW=w['W'],peakDeltaK=w['dK'],peakDeltaSpinK=w['dSpin'],peakMaxSpeed=w['maxSpeed'],
   totalNs=tr['totalNs'],allW=tr['W'],deltaK=tr['dK'],deltaSpinK=tr['dSpin'],peakSpeed=tr['peakSpeed'],peakSpin=tr['peakSpin'],spinReversals=tr['spinReversals'],yawReversals=tr['zReversals'],
   retainedRelease=e['continuousClear'],duelMs=tr['maxDuelMs'],slowMs=tr['maxSlowMs'],rebound=tr['rebound'],early=tr['freshGap'],preload=tr['clearance'],excess=tr['excess'],phantom=tr['falseSingle'],
   notClosing=tr['notClosing'],noCompression=tr['noCompression'],maxMomentumError=tr['maxImpulseError'],maxAngularError=tr['maxAngularError'])
  rows.append(vals)
  print('anchor',compact([vals[k] for k in ('prefix','model','raw','instants','episodes','keptOnly','peak','peakOnsets','peakTimes','peakAt','totalNs','allW','deltaK','peakSpeed','rebound','spinReversals','yawReversals','early','preload','retainedRelease','duelMs','notClosing','noCompression')]))
results['anchor']=rows
cases=read('fresh-stress')
for r in cases:
 print(r['model'],[sum(d[k] for d in r['oracle'][2:]) for k in ('cases','expected','baselineMiss','baselineFalse','rescues','losses','misses','false','gapOver1um','splitLoss','wrongKindOrSpent','mirrorErrors','aboveBoot','repeats')])
results['oracle']=[dict(model=r['model'],primary=[{k:v for k,v in d.items() if k!='example'} for d in r['oracle']],sixStepEvents=sum(len(s['events']) for s in r['negative']),raceDifferences=sum(not q['equal'] for q in r['pairs'])) for r in cases]
results['height']=read('fresh-vertical')
results['live']=[]
for name in ['stock','chosen','minimal','early','r9']:
 group=[r for r in read('fresh-live') if r['model']==name]
 rec=dict(model=name,sameSamples=sum(r['sameSample'] for r in group),sameImpulses=sum(r['sameImpulses'] for r in group),highSteps=sum(r['highSteps'] for r in group),
  highInstants=sum(r['highInstants'] for r in group),mismatch=max(r['powerMismatch'] for r in group),vector=max(r['vectorMismatch'] for r in group),
  passiveMismatch=sum(r['passiveMismatch'] for r in group),sweepNonClosing=sum(len(r['actualNonclosing']) for r in group),episodes=sum(r['episodes']['all']['distinct'] for r in group),
  peaks=[r['summary']['peak']['peak'] for r in group],**{k:sum(r['summary'][k] for r in group) for k in ['impulses','groups','strikes','freshGap','clearance','falseSingle','reused','duplicates','excess','rebound','zReversals']})
 results['live'].append(rec)
 if name in ('chosen','early','r9'):print('live',rec)
results['squeeze']=[]
for name in ['stock','chosen','minimal']:
 for z in [0,.06,.12,.124]:
  a=[r for r in read('fresh-squeeze') if r['model']==name and r['c']['z']==z]
  rec=dict(model=name,z=z,raw=sum(r['impulses'] for r in a),episodes=sum(r['episodes']['all']['distinct'] for r in a),peak=max(r['peak']['peak'] for r in a),
    maxOverlap=max(r['worst'] for r in a),aboveCompliance=sum(r['worst']>.00200001 for r in a),worstCase=max(a,key=lambda r:r['worst'])['c'],
    last=max(r['lastPress'] for r in a),after100ms=sum(r['after'] for r in a),maxSlowMs=max(r['maxSlowMs'] for r in a),maxDuelMs=max(r['maxDuelMs'] for r in a),
    finalTwo=sum(len([x for x,d in r['endNear'] if d<.00200001])>1 for r in a),excess=sum(r['excess'] for r in a),overlapSteps=[r['c'] for r in a if r['worst']>.00200001])
  results['squeeze'].append(rec)
  if z==.124 and name=='chosen':print('squeeze',rec)
results['motor']=[]
for name in ['stock','chosen','early','r9']:
 a=[r for r in read('fresh-motor') if r['model']==name]
 rec=dict(model=name,n=len(a),identical=sum(r['same'] for r in a),raw=sum(r['impulses'] for r in a),episodes=sum(r['episode']['all']['distinct'] for r in a),
  peak=max(r['peak']['peak'] for r in a),endingTwo=sum(r['leftover'] for r in a),endingNames=[r['name'] for r in a if r['leftover']],aboveCompliance=sum(r['worstOverlap']>.00200001 for r in a),
  maxOverlap=max(r['worstOverlap'] for r in a),maxSlowMs=max(r['maxSlowMs'] for r in a),maxDuelMs=max(r['maxDuelMs'] for r in a),early=sum(r['freshGap'] for r in a),excess=sum(r['excess'] for r in a),
  slowAfter=sum(r['postReleaseSlow'] for r in a),symmetry=read('fresh-motor-'+name+'-symmetry'))
 results['motor'].append(rec)
 if name=='chosen':print('motor',rec)
results['tapes']=read('chosen-dev-cost')['panels']
print('vertical precision',[(x['kind'],x['maxEarlyUs'],x['maxLateUs'],x['maxSplitUs']) for x in cases[0]['oracle'][2:]])
print('prior and chosen matches',[(x['seed'],x['raw'],x['strikes'],x['maxPowerMismatch'],x['maxTravelMismatch'],len(x['gaps']),len(x['separateSpeed'])) for x in chosen['free']])
save('results',results)

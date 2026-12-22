from pathlib import Path
import json,hashlib,os,subprocess,gzip
p=Path(__file__).parent
def read(s):return json.loads((p/(s+'.json')).read_text())
v=read('validation')
print('burst')
for r in v['burst']:
 if r['name']in ('stock','unified'): print(r['prefix'],r['name'],r['summary']['raw'],r['episodes']['window']['raw'],r['episodes']['window']['distinct'],r['episodes']['all']['distinct'],r['summary']['high'],r['summary']['early'],r['summary']['preload'],r['episodes']['recoilResets'],r['episodes']['maxJump'])
for r in v['fixed']:
 if r['name']=='unified':print('isolated',r['step'],r['prefix'],r['raw'],[(round(e[2],6),round(1e3*e[3],6))for e in r['events']])
for n in ['stock','flat','r7','cylinder','precise','catch','unified']:
 s=v['air'][n];w=v['weak'][n];print(n,s['correct'],s['false'],s['miss'],s['early'],s['late'],w['correct'],w['classes']['incoming']['wrong'],w['classes']['strong']['wrong'],w['manual'],w['spend'])
for n in ['stock','flat','cylinder','unified']:print('edges',n,v['edges'][n]['all'])
for r in read('verified-live-comparison'):
 if r['seed']==2201 and r['model']=='catch'and r['seconds']>12:print('2201 tail',r['labels'])
for n in ['stock','catch','unified']:
 s=v['motor'][n]
 print('motor',n,s['groups'],s['nonclosing'],s['repeat'],s['maxExcess'],s['maxMismatch'],s['order'],s['mirror'],s['unjustified'],s['byKind']['solo']['raw'],s['byKind']['solo']['rawPeak'],s['byKind']['weak']['raw'],s['byKind']['weak']['rawPeak'])
print('pressure',v['pressure']['unified'])
for r in read('qualified-paths'):
 if r['model']=='unified':
  g=r['groups'][0]
  print('return',r['c']['k'],g['time'],g['loads'][0]['actual'],g['loads'][0]['after'],g['loads'][0]['normal']['z'],g['dK'],g['W'],r['raw']['lastSupport'],r['atEnd']['gap'])
print('release',read('fresh-signals')[-1])

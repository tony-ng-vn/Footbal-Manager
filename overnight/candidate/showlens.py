import json,sys
r=json.load(open(sys.argv[1]))
print(len(r),'cuts',sum(x['total'] for x in r),'samples')
for x in r:
 if x['w']==840 and not x['high'] or x['lost']+x['clippedBodies']+x['clippedTag']:
  print(x['w'],x['high'],x['player'],x['rival'],x['title'],x['lost'],x['clippedBodies'],x['clippedTag'],x['minHeight'],x['largestHeightStep'],x['separated'])

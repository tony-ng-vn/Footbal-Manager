import json,sys
for path in sys.argv[1:]:
 for row in json.load(open(path)):
  print(row['report']['seed'],{k:v for k,v in row.items() if k not in ['report','allImpacts','tail','bands','observed']})
  for m in row['bands']: print(m)
  for x in row['tail'][-6:]: print(x)
  print("max abs",max(row['allImpacts'],key=lambda r:abs(r['gap'][1])))

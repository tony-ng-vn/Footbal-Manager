"""Validate a small public measurement sample. Do not save individual identities."""
from pathlib import Path
import gzip,hashlib,json,statistics,collections,math
p=Path(__file__).resolve().parent
file=p/'sample_1925299_phase406.jsonl.gz'
assert hashlib.sha256(file.read_bytes()).hexdigest()=='eb10f537c5c3b3c80018d5670f16cb788b14a3529d0be0b36a077bd1b41aeb4a'
records=0; obs=0; poses=0; flags=collections.Counter(); series=collections.defaultdict(list)
errors=collections.defaultdict(list)
def seconds(s):
 h,m,r=s.split(":")
 return int(h)*3600+int(m)*60+float(r)
with gzip.open(file) as z:
 for i,line in enumerate(z):
  r=json.loads(line)
  if i==0:start=r['frame'];t0=seconds(r['timestamp'])
  assert r['period']==2 and r['frame']==start+i
  assert abs(seconds(r['timestamp'])-t0-i/25)<.0001
  records+=1
  for row in r['player_data']:
   joints=row["joints"]
   flags[f"detected={row['is_detected']} joints={bool(joints)}"]+=1
   if not joints:continue
   series[row['player_id']].append(i)
   poses+=1
   for k,data in joints.items():
    assert len(data['xyz'])==3 and all(map(math.isfinite,data['xyz']))
    obs+=1
    errors[k].append(data['p90_mae_cm'])
assert records==309 and obs==143637,(records,obs)
def qualifying_runs(nums):
 out=[]
 for j,k in enumerate(nums):
  if j==0 or k>nums[j-1]+1:out.append(1)
  else:out[-1]+=1
 return out
runs=[a for nums in series.values() for a in qualifying_runs(nums)]
out=dict(time_samples=records,from_frame=start,to_frame=start+records-1,elapsed=(records-1)/25,valid_joints=obs,
   rows_with_joints=poses,players_with_a_pose=len(series),cross=flags,
   continuous={k:dict(segments=sum(r>=k for r in runs),players=sum(max(qualifying_runs(x))>=k for x in series.values())) for k in (1,6,13,26,51,76,126)},
   median_of_supplied_p90_cm={k:statistics.median(v) for k,v in sorted(errors.items())})
dest=p/'pose-input.json'
if dest.exists():assert json.loads(dest.read_text())==json.loads(json.dumps(out))
else:dest.write_text(json.dumps(out,indent=2)+'\n')
print('rows',poses,'players',len(series),flags,'run counts',out['continuous'])
print('joint diagnostics',[(k,out['median_of_supplied_p90_cm'][k]) for k in ('midHip','lAnkle','rAnkle','lHeel','lBigToe','lShoulder','rShoulder')])

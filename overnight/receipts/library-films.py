"""Inspect packets and timestamps using one short demux per movie. No decode."""
from pathlib import Path
import json,hashlib,subprocess,sys
p=Path(__file__).resolve().parent.parent
d=p/'receipts'
g=json.loads((d/('guide-'+sys.argv[1]+'.json')).read_bytes())
report={}
for name,h in g['files'].items():
 path=p/name
 assert hashlib.sha256(path.read_bytes()).hexdigest()==h
 if path.suffix!='.mp4':continue
 meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_entries','stream=codec_name,width,height,pix_fmt,nb_frames,r_frame_rate,duration:packet=pts_time,flags','-of','json',str(path)]))
 streams=meta['streams']
 assert len(streams)==1
 v=streams[0]; t=sorted(float(q['pts_time']) for q in meta['packets'])
 assert v['codec_name']=='h264' and v['r_frame_rate']=='20/1'
 assert len(t)==int(v['nb_frames']) and len(t)==round(float(v['duration'])*20)
 assert all(abs(20*x-i)<1e-5 for i,x in enumerate(t))
 assert (v['width'],v['height'])==((1024,576) if name.endswith('Stance.mp4') else (1200,750))
 report[name]=dict(sha256=h,frames=len(t),seconds=float(v['duration']),width=v['width'],height=v['height'],codec=v['codec_name'],pixel=v['pix_fmt'],keyFrames=sum('K' in q['flags'] for q in meta['packets']))
 print(name,report[name]['seconds'],len(t),v['pix_fmt'],h[:13])
assert len(report)==6 and sum(z['frames'] for z in report.values())==1824
out=d/('films-'+sys.argv[1]+'.json')
if '--verify' in sys.argv:assert json.loads(out.read_bytes())==report
else:
 with out.open('x') as fp:json.dump(report,fp,indent=1)

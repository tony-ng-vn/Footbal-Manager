from pathlib import Path
import json, subprocess, hashlib, os, sys, re
here=Path(__file__).resolve().parent
root=here.parent
out=here
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def read(f):return json.loads((root/f).read_bytes())
original=read("receipts/guide-6.json")
pin=here/'original.html'
if not pin.exists():
 raw=root/'Start here.html'
 assert sha(raw)==original['guide']
 with pin.open('xb') as o:o.write(raw.read_bytes())
assert sha(pin)==original['guide']
guide=json.loads(pin.read_text().split('const guide=')[1].split('\n')[0])
def validate():
 missing=[]
 for rel,h in original['files'].items():
  p=root/rel
  if not p.is_file() or sha(p)!=h:missing.append(rel)
 assert not missing,missing
 assert len(guide['films'])==6
def details(p):
 a=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_frames,duration:packet=pts_time','-of','json',str(p)]))
 info=a['streams'][0];pts=sorted(float(pkt['pts_time']) for pkt in a['packets'])
 assert info['codec_name']=='h264' and info['r_frame_rate']=='20/1'
 assert len(pts)==int(info['nb_frames']) and all(abs(n-20*t)<=1e-5 for n,t in enumerate(pts))
 return {**info,'sha256':sha(p),'bytes':p.stat().st_size}
def make(w,crf):
 validate()
 target=here/('pass-'+str(w)+'-'+str(crf));target.mkdir(exist_ok=True)
 proof={}
 for f in guide['films']:
  name=f['id'];src=root/f['movie'];dest=target/(name+'.mp4')
  if not dest.exists():
   tmp=target/(name+'.pending.mp4')
   assert not tmp.exists()
   h=round(w*(9/16 if f.get('wide') else 5/8)/2)*2
   scale=f'scale={w}:{h}:flags=lanczos:out_range=tv,format=yuv420p,setsar=1'
   subprocess.run(['ffmpeg','-v','error','-nostdin','-n','-threads','1','-filter_threads','1','-i',str(src),'-an','-vf',scale,'-c:v','libx264','-threads','1','-preset','veryfast','-crf',str(crf),'-g','20','-movflags','+faststart','-map_metadata','-1',str(tmp)],check=True)
   os.rename(tmp,dest)
  facts=details(dest)
  assert float(facts['duration'])==f['seconds'] and facts['pix_fmt']=='yuv420p'
  assert int(facts['nb_frames'])==round(f['seconds']*20)
  proof[name]=facts
  print(name,facts['bytes'],facts['nb_frames'],flush=True)
 assert sum(int(f['nb_frames']) for f in proof.values())==1824
 print('total bytes',sum(f['bytes'] for f in proof.values()))
 receipt=target/'verify.json'
 if receipt.exists():assert json.loads(receipt.read_text())==proof
 else:
  with receipt.open('x') as fp:json.dump(proof,fp,indent=2)
if __name__=='__main__':make(*map(int,sys.argv[1:]))

from prepare import *
def reel():
 validate()
 width=1024
 height=640
 commands=['ffmpeg','-nostdin','-v','error','-xerror','-n','-filter_complex_threads','1']
 meta=[';FFMETADATA1','title=First touch - Six football experiments']
 filts=[];step=0
 for idx,f in enumerate(guide['films']):
  src=root/f['movie']
  assert float(details(src)['duration'])==f['seconds']
  commands.extend(['-threads','1','-i',str(src)])
  h=width*9//16 if f.get('wide') else height
  filts.append(f'[{idx}:v]setpts=PTS-STARTPTS,scale={width}:{h}:flags=lanczos:out_range=tv,format=yuv420p,pad={width}:{height}:0:{(height-h)//2}:black,setsar=1[v{idx}]')
  end=step+round(1000*f['seconds'])
  meta.extend(['[CHAPTER]','TIMEBASE=1/1000',f'START={step}',f'END={end}',f"title={f['tab']}"])
  step=end
 assert step==91200
 chapters=here/'chapters.ffmeta';text='\n'.join(meta)+'\n'
 if chapters.exists():assert chapters.read_text()==text
 else:
  with chapters.open('x') as o:o.write(text)
 filts.append(''.join(f'[v{i}]' for i in range(6))+'concat=n=6:v=1:a=0[v]')
 dest=here/'FirstTouch.mp4'
 tmp=here/'FirstTouch.pending.mp4'
 if not dest.exists():
  commands.extend(['-f','ffmetadata','-i',str(chapters),'-filter_complex',';'.join(filts),'-map','[v]','-map_chapters','6','-map_metadata','6','-an','-c:v','libx264','-threads','1','-preset','veryfast','-pix_fmt','yuv420p','-crf','21','-r','20','-fps_mode','cfr','-g','20','-force_key_frames',','.join(s.split('=')[1]+'ms' for s in meta if s.startswith('START=')),'-movflags','+faststart',str(tmp)])
  subprocess.run(commands,check=True)
  os.rename(tmp,dest)
 facts=details(dest)
 assert int(facts['nb_frames'])==1824 and float(facts['duration'])==91.2 and facts['pix_fmt']=='yuv420p'
 a=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_chapters','-of','json',str(dest)]))['chapters']
 assert len(a)==6
 for ch,f in zip(a,guide['films']):
  assert ch['tags']['title']==f['tab'] and round(1000*(float(ch['end_time'])-float(ch['start_time'])))==round(1000*f['seconds'])
 print(facts,[(ch['start_time'],ch['tags']['title']) for ch in a])
 subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-threads','1','-filter_threads','1','-i',str(dest),'-map','0:v:0','-f','null','-'],check=True)
 print('Entire reel decoded')
 proof={**facts,'chapters':a}
 rec=here/'chapters.json'
 if rec.exists():assert json.loads(rec.read_text())==proof
 else:
  with rec.open('x') as o:json.dump(proof,o,indent=2)
if __name__=='__main__':reel()

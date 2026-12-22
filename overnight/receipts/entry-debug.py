from pathlib import Path
import csv,json,io,subprocess
d=Path(__file__).resolve().parent
src=(d/'entry-sanity.mjs').read_text()
body=src[src.index(" const rs="):src.index(" check(tests,label")]
body=body.replace("measure(tests,label,dt,","measure(r,dt,")
probe="""const fs=require('node:fs');const raw=f=>fs.readFileSync(f);
for(let n=1;n<=2;n++){
 const newrows=[];const measure=(r,dt,x,y,u,v)=>{if(!(x< -17.5||x>=17.5||u<17.5)&&dt<=4+1e-9)newrows.push(r.join(','))};
"""+body+";console.log(JSON.stringify(newrows))}"
data=subprocess.check_output(['node','--single-threaded','-e',probe],cwd=d)
for k,raw in enumerate(data.splitlines(),1):
 js=set(json.loads(raw))
 rs=list(csv.reader(io.StringIO((d/f'arrival-events-{k}.csv').read_text())))[1:]
 keys={(r[0],r[3],r[4]) for r in rs if r[1]=='SET PIECE'}
 py=set()
 for r in rs:
  side=['Home','Away'].index(r[0])
  sign=1 if (k+side+int(r[3]))%2==0 else -1
  if r[1]!='PASS':continue
  if (r[0],r[3],r[4]) in keys or any(t in r[2] for t in ('CLEARANCE','GOAL KICK','HEAD')):continue
  if not r[9] or r[8]==r[9] or not r[8]:continue
  if not 0<int(r[6])-int(r[4])<=100:continue
  if -17.5<=sign*(float(r[10])-.5)*105<17.5 and sign*(float(r[12])-.5)*105>=17.5:py.add(','.join(r))
 print(k, len(py), len(js),len(js-py),len(py-js))
 print('js-only',sorted(js-py)[:4]); print('py-only',sorted(py-js)[:4])

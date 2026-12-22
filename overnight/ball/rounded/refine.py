from pathlib import Path
p=Path(__file__).parent/'controls.mjs'
s=p.read_text()
s=s.replace("const u=1/N,w=at(q,u*DT)\n   if(sample(w.position,vecAt(a,b,u)).gap>1e-12)","let u=null\n   for(let i=1;i<=N;i++) {\n     const t=i/N\n     if(sample(at(q,t*DT).position,vecAt(a,b,t)).gap>1e-12){u=t;break}\n   }\n   if(u!==null)")
p.write_text(s)
p=p.with_name('reversal.mjs')
s=p.read_text().replace("q.position.z===H","Math.abs(q.position.z-H)<1e-9")
p.write_text(s)

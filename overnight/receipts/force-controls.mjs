export function verifyForce(analyzeRunning,inputs) {
 const test=(ok,msg)=>{if(!ok)throw Error(msg)}
 const parts={...inputs}
 const m=inputs['subject02_running.trc'].split('\n').slice(0,6)
 const r=inputs['subject02_running_grf.mot'].split('\n').slice(0,6)
 const names=m[3].trim().split(/\s+/).slice(2),cols=r[5].trim().split(/\s+/)
 for(let t=0;t<=600;t++){
  const q=Array(125).fill(0),g=Array(42).fill(0)
  q[0]=t+1;q[1]=g[0]=t/60
  for(let j=0;j<2;j++){
   const on=(t+10*j)%20<8
   const pre=j?'1_':''
   g[cols.indexOf(pre+'ground_force_vy')]=on?450:0
   g[cols.indexOf(pre+'ground_force_px')]=j?1:-1
   for(const [k,v] of names.entries())if(v.startsWith(j?'L.':'R.')){
     q[2+3*k]=j?1000:-1000
     q[3+3*k]=on?10:90
   }
  }
  if(t<600)m.push(q.join('\t'))
  r.push(g.join('\t'))
 }
 parts['subject02_running.trc']=m.join('\n')
 parts['subject02_running_grf.mot']=r.join('\n')
 const u=analyzeRunning(parts).second
 test(u.main.tp===240&&u.main.fp===0&&u.main.fn===0&&u.main.tn===360&&u.main.unique===29,'split')
 test(u.mapping[0]===240&&u.tests.swapped.tp===0&&u.tests.lagged.tp===0,'side or clock')
 const floor={...parts,'subject02_running.trc':m.slice(0,6).concat(m.slice(6).map(t=>t.split('\t').map((a,i)=>i>1&&a==='90'?'10':a).join('\t'))).join('\n')}
 const v=analyzeRunning(floor).second
 test(v.main.tp===240&&v.main.fp===360&&v.main.unique===0,'flat')
 r[50]='1.35'+r[50].slice(r[50].indexOf('\t'))
 let error=false
 try{analyzeRunning({...parts,'subject02_running_grf.mot':r.join('\n')})}catch(e){error=e.message==='time'}
 test(error,'time error was missed')
 return true
}

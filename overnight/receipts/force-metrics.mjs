export function analyzeRunning(files) {
 const verify=(ok,why)=>{if(!ok)throw new Error(why)}
 const round=v=>Number.isFinite(v)?Math.round(v*1e5)/1e5:null
 const split=t=>t.trim().split(/\s+/)
 const num=l=>split(l).map(Number)
 const trc=files['subject02_running.trc'].trimEnd().split(/\r?\n/)
 const mot=files['subject02_running_grf.mot'].trimEnd().split(/\r?\n/)
 const mapping=files['External_Loads.xml'],range=files['Setup_IK.xml']
 const names=split(trc[3]).slice(2),cols=split(mot[5])
 const samples=trc.slice(6).map(num),loads=mot.slice(6).map(num)
 verify(/^60\s+60\s+600\s+41\s+mm/.test(trc[2].trim()),'unrecognized units')
 verify(samples.length===600&&loads.length===601&&names.length===41&&cols.length===42,'counts')
 verify(/<time_range>\s*0.0+\s+9.983\s*<\/time_range>/.test(range),'kinematic clock')
 verify(mapping.includes('<datafile>subject02_running_grf.mot</datafile>'),'force pair')
 const feet=['R','L'].map((s,i)=>{
  const prefix=i?'1_ground_force_':'ground_force_'
  const xml=mapping.split('<ExternalForce name=')[i+1].split('</ExternalForce>')[0]
  verify(xml.includes('calcn_'+s.toLowerCase()+'</applied_to_body>') && xml.includes('>'+prefix+'v</force_identifier>') && xml.includes('>'+prefix+'p</point_identifier>'),'leg association')
  const markers=['Heel','Toe.Tip','Toe.Lat','Toe.Med'].map(n=>names.indexOf(s+'.'+n))
  const [v,x,z]=['vy','px','pz'].map(k=>cols.indexOf(prefix+k))
  verify([...markers,v,x,z].every(x=>x>=0),'missing sensor')
  return {pos:markers.map(n=>2+n*3),v,x,z}
 })
 const lab=Array.from({length:2},()=>[]),hz=60
 let maxClock=0
 for(let t=0;t<samples.length;t++){
  const m=samples[t],l=loads[t]
  verify(m.length===125&&l.length===42&&m[0]===t+1,'width')
  maxClock=Math.max(maxClock,Math.abs(m[1]-l[0]))
  verify(Math.abs(m[1]*hz-t)<.04&&Math.abs(l[0]*hz-t)<.04&&maxClock<.00101,'time')
  for(const [i,{pos,v,x,z}] of feet.entries()){
   const marks=pos.map(j=>m[j+1])
   verify([l[v],...marks].every(Number.isFinite),'height/load')
   const dist=j=>Math.min(...feet[j].pos.map(k=>Math.hypot(m[k]*.001-l[x],m[k+2]*.001-l[z])))
   lab[i].push({marks,n:l[v],d:dist(i),cross:dist(1-i)})
  }
 }
 verify(Math.abs(loads.at(-1)[0]-10)<.001,'trailing clock')
 let reference=[]
 for(const leg of lab){
  const base=leg[0].marks.map((_,j)=>leg.slice(0,300).map(x=>x.marks[j]).sort((x,y)=>x-y)[14])
  reference.push(base.map(round))
  leg.forEach(q=>{q.height=q.marks.map((v,i)=>v-base[i])})
 }
 const result={version:1,samples:samples.length,loads:loads.length,hz,maxClock,reference,first:{},second:{}}
 const episode=(b)=>{
  const result=[]
  for(let i=1;i<b.length-1;i++)if(b[i]&&!b[i-1]){
    let end=i
    while(end<b.length&&b[end])end++
    if(end<b.length)result.push([i,end])
  }
  return result
 }
 for(const [name,start] of [['first',0],['second',300]]){
  const section=result[name]
  let same=0,sub=0
  for(let i=0;i<2;i++)for(let k=start;k<start+300;k++){
   const q=lab[i][k]
   if(q.n>=200&&lab[1-i][k].n<20){
    verify(Number.isFinite(q.d+q.cross),'missing COP')
    same+=q.d<q.cross;sub++
   }
  }
  section.mapping=[same,sub]
  const measure=(band=3,N=50,cols=[0,1,2,3],sides=[0,1],swap=0,lag=0,span=0)=>{
   let tp=0,fp=0,tn=0,fn=0,total=0,miss=0,all=0,hits=0
   const offsets=[]
   for(const i of sides){
    const act=[],pred=[]
    for(let k=start+span;k<start+300;k++){
     const q=lab[i][k],F=lab[swap?1-i:i][k-lag].n
     const yes=F>=N,low=Math.min(...cols.map(j=>q.height[j]))<=band
     act.push(yes);pred.push(low)
     if(yes&&low)tp++
     else if(yes)fn++
     else if(low)fp++
     else tn++
     if(yes){total+=F;if(!low)miss+=F}
    }
    const supports=episode(act),windows=episode(pred)
    all+=supports.length
    for(const [a,b] of supports){
      const meeting=windows.filter(([x,y])=>x<b&&y>a)
      if(meeting.length!==1)continue
      const [x,y]=meeting[0]
      if(supports.filter(([a,b])=>a<y&&b>x).length!==1)continue
      offsets.push([i,start+span+a,b-a,x-a,y-b])
      hits++
    }
   }
   return {band,N,tp,fp,tn,fn,precision:round(tp/(tp+fp)),recall:round(tp/(tp+fn)),jaccard:round(tp/(tp+fp+fn)),missedImpulseShare:round(miss/total),supports:all,unique:hits,...(band===3&&N===50&&cols.length===4&&sides.length===2&&lag===0&&!swap&&!span?{offsets}:{})}
  }
  section.main=measure()
  section.bySide=[0,1].map(i=>measure(3,50,undefined,[i]))
  section.tests={swapped:measure(3,50,undefined,undefined,1),common:measure(3,50,undefined,undefined,0,0,9),
         lagged:measure(3,50,undefined,undefined,0,9,9),heel:measure(3,50,[0]),toes:measure(3,50,[1,2,3])}
  section.sensitivity=[1,3,5,10,20].flatMap(b=>[20,50,100,200].map(n=>measure(b,n)))
 }
 return result
}

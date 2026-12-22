// Observe the real integrated path separately from the caller's chord.
// A positive support gap and a small fresh sweep timing error are different mechanisms.
export function crossing({q,lo,hi,start,end},i,travel,D,DT) {
  const a=start[i],b=end[i]
  function gap(t) {
    const p=travel(q,DT*(t-lo)).position
    return Math.hypot(p.x-a.x-(b.x-a.x)*t,p.y-a.y-(b.y-a.y)*t)-D
  }
  const initialGap=gap(lo),hitGap=gap(hi)
  if(initialGap<=0)return {initialGap,hitGap,dt:(hi-lo)*DT}
  let lower=lo,upper=null
  for(let j=1;j<=128;j++){
    const t=lo+(1-lo)*j/128
    if(gap(t)<=0){upper=t;break}
    lower=t
  }
  if(upper===null&&hitGap<=0){lower=lo;upper=hi}
  if(upper===null)return {initialGap,hitGap,unreached:true}
  for(let j=0;j<32;j++){
    const t=.5*(lower+upper)
    if(gap(t)<=0)upper=t
    else lower=t
  }
  return {initialGap,hitGap,integrated:upper,dt:(hi-upper)*DT}
}

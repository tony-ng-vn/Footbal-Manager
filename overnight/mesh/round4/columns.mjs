// A transverse cell stores the furthest possible depth of A, including
// the endpoints of every triangle whose swept projection meets the cell.
// It must be strictly below every possible near depth of B in that cell.
// This also excludes an occupied start, even for nested closed components.
export function columns(index,a,b,c,d,left,right,pad,step) {
  // Try the horizontal axis with the least global overlap first.
  const order=[0,1].sort((i,j)=>Math.max(left[j]-right[j+3],right[j]-left[j+3])-
    Math.max(left[i]-right[i+3],right[i]-left[i+3]))
  let failed
  for(const axis of order) {
    const other=1-axis
    const flip=left[axis]+left[axis+3]>right[axis]+right[axis+3]
    const [p,q,x,y,l,r]=flip?[c,d,a,b,right,left]:[a,b,c,d,left,right]
    const low=j=>Math.floor((Math.max(l[j],r[j])-pad)/step)
    const high=j=>Math.floor((Math.min(l[j+3],r[j+3])+pad)/step)
    const u=low(other),h=low(2),end=high(other),top=high(2)
    const width=end-u+1,size=width*(top-h+1)
    if(size<=0 || size>200000) return {clear:false,by:'cell-budget'}
    const depths=new Float64Array(size).fill(-Infinity)
    const faces=new Int32Array(size)
    let slack=Infinity,cell
    function project(start,finish,far) {
      const s=start.v,t=finish.v
      for(let n=0;n<index.length;n+=3) {
        const i=index[n]*3,j=index[n+1]*3,k=index[n+2]*3
        const value=far?
          Math.max(s[i+axis],s[j+axis],s[k+axis],t[i+axis],t[j+axis],t[k+axis])+pad:
          Math.min(s[i+axis],s[j+axis],s[k+axis],t[i+axis],t[j+axis],t[k+axis])-pad
        // No boundary extremum on this side can reach the other body.
        if(far?value<r[axis]-pad:value>l[axis+3]+pad) continue
        const first=Math.max(u,Math.floor((Math.min(s[i+other],s[j+other],s[k+other],
          t[i+other],t[j+other],t[k+other])-pad)/step))
        const last=Math.min(end,Math.floor((Math.max(s[i+other],s[j+other],s[k+other],
          t[i+other],t[j+other],t[k+other])+pad)/step))
        if(first>last) continue
        const bottom=Math.max(h,Math.floor((Math.min(s[i+2],s[j+2],s[k+2],t[i+2],t[j+2],t[k+2])-pad)/step))
        const highZ=Math.min(top,Math.floor((Math.max(s[i+2],s[j+2],s[k+2],t[i+2],t[j+2],t[k+2])+pad)/step))
        for(let iz=bottom;iz<=highZ;iz++) for(let ix=first;ix<=last;ix++) {
          const pos=(iz-h)*width+ix-u
          if(far) {
            if(value>depths[pos]) {
              depths[pos]=value
              faces[pos]=n/3
            }
          } else if(value-depths[pos]<slack) {
            slack=value-depths[pos]
            cell={ix,iz,axis,flip,step,units:slack,faces:flip?[n/3,faces[pos]]:[faces[pos],n/3]}
          }
        }
      }
    }
    project(p,q,true)
    project(x,y,false)
    if(slack>0) return {clear:true,by:'columns',witness:cell}
    failed??=cell
  }
  return {clear:false,by:'columns',witness:failed}
}

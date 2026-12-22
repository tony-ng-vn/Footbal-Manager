import {createInterface} from 'node:readline'
import {pose,marks,start,project} from './study.mjs'

// Hold out every third sample, including 12.48. Regularize toward the
// original stride in fit.py. No ball positions or contact labels in the loss.
for await (const line of createInterface({input:process.stdin})){
  const fit=JSON.parse(line)
  const errors=[]
  for(const [i,mark] of marks.entries()){
    if(i%3===0)continue
    const {p}=pose(mark.time-start,{fit})
    for(const name of ['Head','LeftLeg','RightLeg','LeftFoot','RightFoot']){
      if(!mark[name])continue
      const uv=project(p[name].clone().sub(p.Hips))
      const weight=name.endsWith("Leg")?Number(process.argv[2]):1
      errors.push(...uv.map((v,j)=>weight*(v+mark.Hips[j]-mark[name][j])))
    }
  }
  console.log(JSON.stringify(errors))
}

import { stop } from './range.ts'
import { measure } from './deliveries.ts'
import { rng } from '../../../src/random.ts'
const cases = []
for (let i=0; i<120; i++) {
  const random=rng(9863000+i), heading=(random()*2-1)*Math.PI
  const s=[.5,2.7,4,11,12][i%12] ?? .5+random()*11.5
  const end=stop(s)
  for(const phase of [0,.05,.25,.5,.75,.95]) {
    const actual=measure(s,heading,phase?'sweep':'impact',phase).stop
    cases.push({s,end,phase,bias:end-actual, relative:(end-actual)/end})
  }
}
for(let hi of [1,2,3,4,5,6,7,8,9,10,11,12]){
  const rows=cases.filter(r=>r.s>hi-1&&r.s<=hi)
  console.log(hi,rows.length, Math.max(...rows.map(r=>r.bias))*1e6, Math.max(...rows.map(r=>r.relative))*1e6, Math.min(...rows.map(r=>r.relative))*1e6)
}

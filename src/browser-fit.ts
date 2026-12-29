// Small local counterpart to the PyTorch experiment. Keep the same two
// independent BCE targets, shared forward pass and paired simulator labels.
import initial from '../research/intelligence/checkpoints/untrained.json' with {type:'json'}
import samples, { type Samples } from './browser-samples.ts'
import { choose, forward, passInput, reflect, timings, type Network } from './pass-model.ts'
import { passOptions, passStart } from './pass-scenarios.ts'
import { finishPossession, type World } from './possession.ts'
import { rng } from './random.ts'

function targets(world:World) {
  return timings.map(t=>{
    const {control,touches} = finishPossession(world,passOptions(t))
    return Number(control==='home-7' && touches[0]?.player==='home-8' && touches[0].action==='pass')
  })
}

export function packRange({first,count}:Samples) {
  let labels=''
  for(let i=0;i<count;i++) labels+=targets(passStart(first+i)).join('')
  return {first,count,labels}
}

export function packSamples() {
  return {validation:packRange(samples.validation),training:packRange(samples.training)}
}

function* examples({first,count,labels,save}:Samples, batch=1) {
  const helpers=import.meta.env?.DEV && !labels ? samples.assist?.(first,count) : undefined
  const rows=[]
  for(let i=0;i<count;i++){
    const world=passStart(first+i)
    const pair=helpers?.next(i)
    const y=labels ? timings.map((_,j)=>Number(labels[i*timings.length+j])) : pair ?? targets(world)
    rows.push({x:reflect(passInput(world)),y})
    if((!labels && !pair) || (i+1)%batch===0) yield null
  }
  helpers?.close()
  if(import.meta.env?.DEV) save?.(rows.map(row=>row.y.join('')).join(''))
  return rows
}

export type Update = {
  step:number, batch:number, loss:number, gradient:number,
  before:number, after:number, mean:number, square:number,
  p:number, y:number, h:number, z:number
}

// Training updates each row in place. Keep the numeric arrays independent
// for the working model and every checkpoint used by replay.
function copyWeights({w1,b1,w2,b2}:Network):Network {
  return {
    w1:w1.map(row=>row.slice()), b1:b1.slice(),
    w2:w2.map(row=>row.slice()), b2:b2.slice(),
  }
}

export function* fit(trace?: (u:Update)=>void) {
  const random = rng(17)
  const weights = copyWeights(initial)
  const {w1,b1,w2,b2} = weights
  const params = [...w1,b1,...w2,b2]
  const zeros = () => params.map(row=>row.map(()=>0))
  const m = zeros(), v = zeros()
  let step = 0
  const valid = yield* examples(samples.validation)
  let train:typeof valid = []
  for(let epoch=0;epoch<=60;epoch++){
    let received=0, loss=0, hits=''
    for(const {x,y} of valid){
      const {scores,logits} = forward(weights,x)
      const hit=y[choose(scores)]
      hits+=hit
      received+=hit
      logits.forEach((z,i)=>loss+=Math.max(z,0)-y[i]*z+Math.log1p(Math.exp(-Math.abs(z))))
    }
    yield {epoch, hits, weights:copyWeights(weights), reception:received/valid.length, bce:loss/(valid.length*2)}
    if(epoch===60) return
    if(epoch===0){
      // With labels in the bundle, yield between small groups of inputs during playback.
      train = yield* examples(samples.training,32)
      yield 'ready' as const
    }
    for(let i=train.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      ;[train[i],train[j]]=[train[j],train[i]]
    }
    for(let start=0;start<train.length;start+=128){
      const batch=train.slice(start,start+128)
      const g=zeros()
      let batchLoss=0
      for(const {x,y} of batch){
        const {hidden,scores,logits}=forward(weights,x)
        if(trace) logits.forEach((z,i)=>batchLoss+=Math.max(z,0)-y[i]*z+Math.log1p(Math.exp(-Math.abs(z))))
        const d=scores.map((s,i)=>(s-y[i])/(2*batch.length))
        const n=hidden.length
        for(let i=0;i<2;i++){
          g[n+3][i]+=d[i]
          for(let j=0;j<n;j++) g[n+1+i][j]+=d[i]*hidden[j]
        }
        for(let j=0;j<n;j++){
          const dz=(d[0]*w2[0][j]+d[1]*w2[1][j])*(1-hidden[j]**2)
          g[n][j]+=dz
          for(let k=0;k<x.length;k++) g[j][k]+=dz*x[k]
        }
      }
      // Trace one connection from hidden unit 1 into the immediate-pass logit.
      const before=w2[0][0]
      const first=trace && forward(weights,batch[0].x)
      step++
      const a=1-.9**step, b=1-.999**step
      params.forEach((row,i)=>row.forEach((p,j)=>{
        m[i][j]=.9*m[i][j]+.1*g[i][j]
        v[i][j]=.999*v[i][j]+.001*g[i][j]**2
        row[j]=p-.01*(m[i][j]/a)/(Math.sqrt(v[i][j]/b)+1e-8)
      }))
      const row=w1.length+1
      if(trace && first) trace({step,batch:batch.length,loss:batchLoss/(2*batch.length),
        gradient:g[row][0],before,after:w2[0][0],mean:m[row][0]/a,square:v[row][0]/b,
        p:first.scores[0],y:batch[0].y[0],h:first.hidden[0],z:first.logits[0]})
    }
  }
}

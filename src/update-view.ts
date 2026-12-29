import { passStart, passOptions } from './pass-scenarios.ts'
import { finishPossession } from './possession.ts'
import { forward, passInput, reflect, timings, type Network } from './pass-model.ts'

export type Batch = {
  step:number, weights:Network, gradient:number[], m:number[], v:number[],
  loss:number, indices:number[], hits:string, decisions:string
}
const names=['Pass length','Run-up length','Defender along','Defender across','Speed along','Speed across']
const f=(n:number)=>Math.abs(n)<.00001 && n!==0?n.toExponential(3):n.toFixed(5)
const flatten=(w:Network)=>[...w.w1.flat(),...w.b1,...w.w2.flat(),...w.b2]

// The live trainer splits the same training set each epoch. Its update file has
// no epoch field, so check the Adam steps and the published end state.
export function completeBatches(batches:Batch[], checkpoint:{epoch:number,hits:string,decisions?:string,weights:Network}){
  if(!Array.isArray(batches) || !batches.length) return false
  const {epoch,hits,weights}=checkpoint
  const params=flatten(weights)
  const vector=(row:number[],size:number)=>Array.isArray(row) && row.length===size && row.every(Number.isFinite)
  const matrix=(rows:number[][],ref:number[][])=>Array.isArray(rows) && rows.length===ref.length &&
    rows.every((row,i)=>vector(row,ref[i].length))
  const bits=(value:string)=>typeof value==='string' && value.length===hits.length && /^[01]+$/.test(value)
  if(!batches.every((b,i)=>b?.step===(epoch-1)*batches.length+i+1 && Number.isFinite(b.loss) &&
    bits(b.hits) && bits(b.decisions) && Array.isArray(b.indices) && b.indices.length &&
    b.indices.every(index=>Number.isSafeInteger(index) && index>=0) &&
    [b.gradient,b.m,b.v].every(row=>vector(row,params.length)) && b.v.every(v=>v>=0) &&
    matrix(b.weights?.w1,weights.w1) && matrix(b.weights.w2,weights.w2) &&
    vector(b.weights.b1,weights.b1.length) && vector(b.weights.b2,weights.b2.length))) return false
  const last=batches.at(-1)!
  return last.hits===hits && (checkpoint.decisions===undefined || last.decisions===checkpoint.decisions) &&
    flatten(last.weights).every((value,i)=>value===params[i])
}

function trainingExample(index:number){
  const seed=1000+Math.floor(index/2)
  const world=passStart(seed,Boolean(index%2))
  const x=reflect(passInput(world))
  const y=timings.map(t=>{
    const end=finishPossession(world,passOptions(t))
    return Number(end.control==='home-7' && end.touches[0]?.player==='home-8' && end.touches[0]?.action==='pass')
  })
  return {index,seed,x,y}
}

const select=(id:string)=>document.getElementById(id) as HTMLSelectElement
const actionName=['Go now','Wait']
export function showMath(batch:Batch, old:Network, lr:number, play:number){
  const row=select('row'), unit=select('unit'), parameter=select('parameter')
  function options(menu:HTMLSelectElement, labels:string[]){
    const i=menu.selectedIndex
    menu.replaceChildren(...labels.map((s,j)=>new Option(s,String(j))))
    menu.selectedIndex=i>=0 && i<labels.length?i:0
  }
  options(row,batch.indices.map((_,i)=>'Example '+(i+1)))
  options(unit,old.b1.map((_,i)=>'Unit '+(i+1)))
  options(parameter,['Go weight','Wait weight',...names.map(n=>n+' weight'),'Unit bias','Go bias','Wait bias'])
  // Unit and parameter changes share one example. Its index includes the mirror bit.
  let example:ReturnType<typeof trainingExample>|undefined
  function render(){
    const index=batch.indices[row.selectedIndex], j=unit.selectedIndex, k=parameter.selectedIndex
    if(!example || example.index!==index) example=trainingExample(index)
    const {seed,x,y}=example
    const {hidden,logits,scores}=forward(old,x)
    const d=scores.map((s,i)=>s-y[i])
    const dz=(d[0]*old.w2[0][j]+d[1]*old.w2[1][j])*(1-hidden[j]**2)
    // PyTorch parameter order: 16×6, 16, 2×16, 2.
    const p=k<2?112+k*16+j:k<8?6*j+k-2:k===8?96+j:144+k-9
    const contribution=(k<2?d[k]*hidden[j]:k<8?dz*x[k-2]:k===8?dz:d[k-9])/(2*batch.indices.length)
    const m=batch.m[p]/(1-.9**batch.step), v=batch.v[p]/(1-.999**batch.step)
    const w=flatten(old)[p], next=flatten(batch.weights)[p]
    const line=(title:string,value:string)=>'<div><small>'+title+'</small><div>'+value+'</div></div>'
    const predictions=(weights:Network)=>forward(weights,reflect(passInput(passStart(play)))).scores
    const earlier=predictions(old), later=predictions(batch.weights)
    const pair=(values:number[])=>values.map((s,i)=>actionName[i]+' '+f(s)).join(' · ')
    const bce=logits.map((z,i)=>Math.max(z,0)-y[i]*z+Math.log1p(Math.exp(-Math.abs(z))))
    document.getElementById('equations')!.innerHTML=[
      line('1 · Training play '+seed+' · scaled inputs × weights',x.map((v,i)=>names[i]+' '+f(v)+' × '+f(old.w1[j][i])).join('<br>')),
      line('2 · Hidden unit '+(j+1),'tanh(sum + bias '+f(old.b1[j])+') = '+f(hidden[j])),
      line('3 · All 16 units → scores',scores.map((s,i)=>actionName[i]+' · sigmoid('+f(logits[i])+') = '+f(s)+' · actual '+y[i]).join('<br>')),
      line('4 · Prediction error · −y ln p − (1−y) ln(1−p)',pair(bce)+'<br>Average across both choices and '+batch.indices.length+' plays = '+f(batch.loss)),
      line('5 · Backward through both outputs · p − actual',pair(d)+'<br>Hidden gradient · Σ(error × weight) × (1 − h²) = '+f(dz)),
      line('6 · Selected parameter · gradient of average loss','This example contributes '+f(contribution)+'<br>Whole batch g = '+f(batch.gradient[p])),
      line('7 · Adam remembers earlier gradients','m = 0.9 m₀ + 0.1 g = '+f(batch.m[p])+'<br>v = 0.999 v₀ + 0.001 g² = '+f(batch.v[p])+'<br>Bias corrected at step '+batch.step+' · m̂ = '+f(m)+' · v̂ = '+f(v)),
      line('8 · Weight or bias update','w − '+lr+' m̂ / (√v̂ + 10⁻⁸)<br>'+f(w)+' → '+f(next)),
      line('9 · On-screen play '+play+' · all 146 parameters updated','Before · '+pair(earlier)+'<br>After · '+pair(later))
    ].join('')
  }
  row.onchange=unit.onchange=parameter.onchange=render
  render()
}

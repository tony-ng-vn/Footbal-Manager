// Read-only runner. Substitute one file in memory. Never import a geometry variant.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { hash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
export const base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
export const path='src/small-match/rules/compression.ts'
export const url=p=>pathToFileURL(p).href
export const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
export const sha=o=>hash('sha256',typeof o==='string'?o:JSON.stringify(o,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v))
export const git=(...argv)=>execFileSync('git',argv,{encoding:'utf8'}).trimEnd()
export const stock=p=>execFileSync('git',['show',base+':'+p],{encoding:'utf8'})
export const model=process.argv[2]||'work'
assert.equal(git('rev-parse','HEAD'),base)
assert.equal(git('diff','--name-only',base,'--','src',':!'+path),'')
export const source=model==='stock'?stock(path):model==='work'?readFileSync(path,'utf8'):read('./trials/'+model+'.ts')
export const version={base,model,hash:sha(source)}
export function inject(tag,call=()=>{}) {
  const hook=registerHooks({load(u,ctx,next) {
    if(u===url(path)+tag) return {source,shortCircuit:true,format:'module-typescript'}
    return call(u,ctx,next)??next(u,ctx)
  }})
  return ()=>hook.deregister()
}
export async function direct() {
  const stop=inject('?lab')
  try { return await import(url(path)+'?lab') } finally {stop()}
}
export const {MASS:m,RADIUS:r,DT}=await import(url('src/physics/types.ts'))
export const {rng}=await import(url('src/random.ts'))
export const {impact}=await import(url('src/physics/strike.ts'))
export const M=2.5,I=2*m*r*r/3
assert(stock('src/physics/strike.ts').includes('const FOOT_MASS = '+M))
assert(stock('src/small-match/ankle.ts').includes('const footMass = '+M))
export const v=(x=0,y=0,z=0)=>({x,y,z})
export const length=a=>Math.hypot(a.x,a.y,a.z)
export const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
export const scale=(a,s)=>v(a.x*s,a.y*s,a.z*s)
export const add=(a,b,s=1)=>v(a.x+s*b.x,a.y+s*b.y,a.z+s*b.z)
export const sub=(a,b)=>add(a,b,-1)
export const cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
export const unit=a=>scale(a,1/length(a))
export const ball=(velocity=v(),spin=v())=>({position:v(),velocity,spin})
export const foot=(index,normal,foot,strike=false)=>({index,normal,foot,strike})
export const K=b=>.5*(m*dot(b.velocity,b.velocity)+I*dot(b.spin,b.spin))
export const motion=b=>[...Object.values(b.velocity),...Object.values(b.spin)]
export const surface=(b,a)=>add(b.velocity,cross(b.spin,a))
export const material=strike=>strike?{mu:.45,e:.65}:{mu:.08,e:.31}
// Independent SI audit. Infer each opponent's recoil from the reported ball momentum share.
// For one wall the residual impulse is its reaction. No infinite wall mass enters K.
export function audit(input,cs,output,walls=[]) {
  const b=output.ball
  assert(walls.length<=1)
  const ballK=K(b)-K(input)
  let footK=0,drive=0,normalWork=0,tangentWork=0
  let dp=scale(sub(b.velocity,input.velocity),m),dl=scale(sub(b.spin,input.spin),I)
  const loads=[]
  function load(c,J,wall=false) {
    const n=c.normal,arm=scale(n,-r)
    const Jn=dot(J,n),Jt=add(J,n,-Jn)
    const mu=wall?.24:material(c.strike).mu
    const after=wall?v():add(c.foot,J,-1/M)
    const rel0=sub(surface(input,arm),c.foot),rel1=sub(surface(b,arm),after)
    const u0=dot(rel0,n),u1=dot(rel1,n)
    const vt=add(rel1,n,-u1)
    const Wn=.5*(u0+u1)*Jn,Wt=.5*dot(add(rel0,rel1),Jt)
    const fk=wall?0:.5*M*(dot(after,after)-dot(c.foot,c.foot))
    const wallOrFoot=wall?scale(J,-1):scale(sub(after,c.foot),M)
    dp=add(dp,wallOrFoot)
    dl=add(dl,cross(arm,wallOrFoot))
    normalWork+=Wn;tangentWork+=Wt;footK+=fk;drive+=dot(J,c.foot)
    // Stationary tangents are allowed inside the disk. Sliding impulses oppose final slip.
    const projected=add(Jt,vt,-m)
    const target=scale(projected,Math.min(1,Math.max(0,mu*Jn)/(length(projected)||1)))
    loads.push({index:c.index,wall,strike:c.strike,normal:n,foot:c.foot,after,J,Jn,Jt,u0,u1,vt,Wn,Wt,fk,
      frictionResidual:length(sub(Jt,target)),cone:Math.max(0,length(Jt)-mu*Jn,-Jn),closing:Math.max(0,-u1)})
  }
  assert.equal(cs.length,output.changes.length)
  for(const c of cs) load(c,scale(output.changes.find(d=>d.index===c.index).change,m))
  if(walls.length) load(foot(-1,walls[0],v()),{...dp},true)
  const dK=ballK+footK
  const errors={momentum:length(dp),angular:length(dl),work:Math.abs(dK-normalWork-tangentWork),
    excess:Math.max(0,dK),cone:Math.max(0,...loads.map(c=>c.cone)),
    closing:Math.max(0,...loads.map(c=>c.closing)),friction:Math.max(0,...loads.map(c=>c.frictionResidual))}
  const finite=[...motion(b),...Object.values(errors),...loads.flatMap(c=>[c.Wn,c.Wt,c.Jn,c.u1])].every(Number.isFinite)
  assert(finite)
  return {input,b,loads,ballK,footK,dK,drive,normalWork,tangentWork,errors}
}

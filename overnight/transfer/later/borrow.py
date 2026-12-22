from reuse import *
P=Path(os.environ['P'])
pins=json.loads((E/'shoe/freeze.json').read_text())['files']
used={}
def verified(group,name):
    s=fetch(group,name)
    k='research/phase1/'+group+'/'+name
    h=hashlib.sha256(s.encode()).hexdigest()
    assert h==pins[k],k
    used[k]=h
    return s
def between(s,a,b):
    return s[s.index(a):s.index(b,s.index(a))]
v=verified('encounter','actor.mjs')
v=v.replace("../feet/feet.mjs","../transfer/gait.mjs").replace('motion.Right','motion')
v=v.replace('let shape, clips, left','let shape, clips').replace("  left ??= makeClips(motion.Left,['Kick'])[0]\n",'')
v=v.replace('clips,left','clips').replace("pose:(pose,side)=>model.pose(pose,undefined,side==='Left')","pose:p=>model.pose(p)")
s=between((P/'picture.mjs').read_text(),'function interpolate','function unassisted')
v=v.replace('let shape, clips',"""import { wrap } from '../../../src/body/controller.ts'
import { point, lerp } from '../transfer/sweep.mjs'

// The unchanged heading, phase and yaw interpolation of transfer/picture.
// No target, touch animation, prescribed kick or post-touch input.
export """+s+'let shape, clips')
write('actor.mjs','// From encounter/actor with one ordinary motion and the transfer pose convention.\n'+v)
write('isolate.mjs',verified('shoe','isolate.mjs'))
s=verified('shoe','reference.mjs')
v=between(s,'// Independent measurement','export function reader')
v=v.replace("import { actor } from '../encounter/actor.mjs'","import { actor, interpolate } from './actor.mjs'")
v=v.replace("import { seek } from '../encounter/seek.mjs'","import { impact } from '../../../src/physics/strike.ts'")
v=v.replace("import { motion } from '../feet/feet.mjs'","import { centre as centreOf, travel } from '../transfer/sweep.mjs'")
v=v.replace("import { angle, length, response, scale, sub, unit, vec } from './path.mjs'","import { copyBall } from '../transfer/observe.mjs'")
path=verified('shoe','path.mjs')
v+=between(path,'export const vec','export const mix').replace('export const','const')
v+=between(path,'export const unit','export const angle').replace('export const','const')
v+="""
// One match chord, with the clock expressed as a fraction of its original
// step. The complete marker endpoints are retained at all clipped instants.
export function geometryReader() {
  const model=actor(), {mesh}=model
  const {vertices,groups,all}=layout(mesh)
  let s,a,b
  const stats={poses:0,vertices:0,planes:0,windows:0}
  function pose(t) {
    stats.poses++
    const p=interpolate(a,b,t)
    model.pose(p)
    return p
  }
  function ball(t) {
    assert(t>=s.lo && t<=s.hi)
    return t===s.lo?s.start:t===s.hi?s.end:travel(s.start,(t-s.lo)*DT)
  }
  const location=t=>vec(centreOf(ball(t)))
  function bind(segment,start,end) {
    s=segment
    a=start
    b=end
  }
"""
v+=between(s,'  function sample(t)','  function event(t,side)').replace('r.path.centre(t)','location(t)')
v+="""
  function event(t,side) {
    const h=surface(t,side)
    // Use one material witness across the velocity estimates. A change
    // of nearest triangle is not a physical velocity.
    const at=x=>material(x,h)
    const window=Math.min(1/1024,.8*(s.hi-t),.8*(t-s.lo))
    const base={side,fraction:t,point:h.point,gapMm:h.gapMm,normal:h.normal,face:h.face,
      indices:h.indices,bary:h.bary,region:h.region,lowMm:h.lowMm}
    if (window<1e-6) return {...base,reason:'entry at a motion key'}
    const derivative=step=>scale(sub(at(t+step),at(t-step)),1/(2*step*DT))
    const velocity=derivative(window/4), v2=derivative(window)
    const incident=ball(t), closing=dot(sub(velocity,vec(incident.velocity)),h.normal)
    const eps=window/3, sep=x=>length(sub(location(x),at(x)))
    const sweep=(sep(t-eps)-sep(t+eps))/(2*DT*eps)
    const velocityResidual=length(sub(velocity,v2)), closingResidual=Math.abs(sweep-closing)
    const applied=impact(copyBall(incident),obj(velocity),obj(h.normal))
    const residualMm=Math.hypot(1000*(h.ankle[0]-h.fitted.ankle[0]),
      1000*(h.ankle[1]-h.fitted.ankle[1]),h.lowMm-h.fitted.clearance*1000)
    // Check full-face signs with Three on BOTH sides. The last short
    // difference also catches abrupt motion near a reach cutoff.
    const l=surface(t-eps,side), r=surface(t+eps,side)
    const incoming=scale(sub(h.point,at(t-window/16)),16/(DT*window))
    const oneSided=length(sub(velocity,incoming))
    const result={...base,window,incident,velocity,closing,sweep,velocityResidual,closingResidual,
      oneSided,residualMm,beforeMm:l.gapMm,afterMm:r.gapMm,ankle:h.ankle,marker:{toe:h.toe,heel:h.heel}}
    if (Math.abs(h.gapMm)>.002 || !applied || !(sweep>.0001) || velocityResidual>.05 ||
        closingResidual>.05 || oneSided>.05 || !(l.gapMm>0 && r.gapMm<0) || h.lowMm<-.01)
      return {...result,reason:'surface or material velocity tolerance'}
    return {...result,reason:'entry'}
  }

  function scan({pad=1,depth=21,divisions=1}={}) {
    let prev
    const airborne=s.start.position.z>0 || s.start.velocity.z!==0
    const pieces=airborne?Math.max(8,divisions):divisions
    const allowance=airborne?Math.max(6,pad):pad
    for (let j=0;j<pieces;j++) {
      const t=s.lo+(s.hi-s.lo)*(j/pieces)
      const u=j+1===pieces?s.hi:s.lo+(s.hi-s.lo)*((j+1)/pieces)
      const l=prev??sample(t), h=sample(u)
      prev=h
      const threshold=RADIUS+margin(u-t,allowance)+.00001
      const faces=[]
      for (const g of groups) if (!outside(l,h,g.boxes,threshold)) faces.push(...g.faces)
      if (!faces.length) continue
      stats.windows++
      const get=x=>x===t?l:x===u?h:sample(x)
      const v=isolate(get,faces,t,u,{pad:allowance,depth,stats})
      if (v.kind==='clear') continue
      const info={lo:v.lo,hi:v.hi,fraction:v.time??v.lo,side:v.name}
      if (v.kind!=='hit') return {...info,reason:v.kind,detail:v.reason,names:v.names}
      if (v.face.body) return {...info,reason:'body',indices:v.face.indices}
      return {...info,...event(v.time,v.face.side)}
    }
  }
  return {bind,model,pose,scan,ball,surface,material,stats}
}
"""
v=v.replace('const face={indices,index:k/3,side,body:', 'const face={indices,index:k/3,side,name:side,body:')
write('material.mjs','// Adapted from shoe/reference. Same geometry, interval and independent vertex tests.\n'+v)
s=verified('encounter','limbs.mjs')
s=between(s,'function bound','  function stop(paths)')
s=s.replace('export function limbScreen() {\n  const model = actor()','export function limbScreen(model) {')
s=s.replace('const cache = new Map(), recent = new WeakMap(), intervals = new WeakMap()','const recent = new WeakMap()')
s=s.replace('function links(f, side)', 'function links(f)')
s=s[:s.index('    // Cache only')]+'''    model.pose(f)
    const p = model.point
    const all = []
'''+between(s,'      const add =','      if (cache.size').replace('      ','    ')+'''    recent.set(f,all)
    return all
  }
'''
write('links.mjs',"""// Encounter limb bounds. An overlap is a conservative veto, not proof of collision.
import { capsuleEntry, chord, bootRadius, lerp } from './limits.mjs'
import { bodyRadius } from '../../../src/small-match/model.ts'

"""+s)
verified('encounter','geometry.mjs')
(D/'reuse.json').write_text(json.dumps(used,indent=2)+'\n')

// A diagnostic after selection. Compare the actual lost key to a local switch, one runner only.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const base=new URL('.',import.meta.url), path=process.cwd()+'/'
const {play,distance}=await import(path+'research/phase1/locomotion/pace/passage.ts')
const {stock,approach}=await import(path+'research/phase1/locomotion/pace/pace.ts')
const {reference}=await import(path+'src/eleven/match.ts')
const cases=JSON.parse(readFileSync(new URL('held-out.json',base))).lossExamples
const out=[]
for (const r of cases) {
  const {tick,id,seed,sign,goal}=r
  const cfg=reference(seed)
  cfg.homeDirection=sign
  const [line,press]=JSON.parse(readFileSync(new URL('confirmation/reverse/'+seed+'.json',base))).opponent
  Object.assign(cfg.teams[1].plan,{line,press})
  const at=tick-20, end=(tick+21)/20, opts={only:id,at,signAt:at}
  const a=play(cfg,end,stock,opts)
  const i=a.frames[tick].players.findIndex(p=>p.id===id)
  const b=play(cfg,end,approach,{...opts,tape:a.frames})
  const c=play(cfg,end,approach,opts)
  const d=play(cfg,end,approach,{tape:a.frames})
  function examine(s,useTape=false) {
    const records=[]
    let best=0,current=0,closest=Infinity
    for(let t=tick+1;t<=tick+20;t++){
      const f=s.frames[t],p=f.players[i],cmd=f.intents[i],q=s.frames[t-1].intents[i].target
      const gap=distance(p,cmd.target),dGoal=distance(p,goal)
      const speed=Math.hypot(p.vx,p.vy)
      const relative=Math.hypot(p.vx-(cmd.target.x-q.x)*20,p.vy-(cmd.target.y-q.y)*20)
      const usable=!(useTape?a.frames[t]:f).restart && cmd.action==='support' && gap<=.55 && relative<=1
      closest=Math.min(closest,dGoal)
      current=usable?current+1:0
      best=Math.max(best,current)
      records.push({t,action:cmd.action,dGoal,gap,speed,relative,usable})
    }
    return {start:s.prefix,view:s.firstView,firstChanged:s.firstChanged,useful:best>=5,best,closest,records}
  }
  for(const f of [b,c]){
    assert.equal(a.prefix,f.prefix)
    assert.deepEqual(f.frames.slice(0,at+1),a.frames.slice(0,at+1))
  }
  assert.equal(a.firstView,c.firstView)
  const arms={stock:examine(a),allFromKickoff:examine(d,true),oneFromPreviousSecond:examine(b,true),oneLive:examine(c)}
  for(const [k,item] of Object.entries(arms))console.log(k,item.best,item.closest,item.firstChanged)
  for (const [check,arm] of [[r.old,arms.stock],[r.trial,arms.allFromKickoff]]){
    assert.equal(arm.useful,check.useful)
    assert.equal(arm.closest,check.closest)
  }
  out.push({r,at,arms})
}
writeFileSync(new URL('support-check.json',base),JSON.stringify(out,null,2)+'\n',{flag:'wx'})

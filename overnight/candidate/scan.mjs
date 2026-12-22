import { resolve } from 'node:path'
const source = p => import(resolve(p))
const { session }=await source('research/phase1/candidate/record.ts')
const { replay:r, plays } = session()
for (const [i,e] of r.events.entries()) console.log(i,e.kind,e.time,e.player,e.action,e.decisionTick)
for (const id of ['away-6','away-9','home-10','home-6','home-2']) {
  const i=r.roster.findIndex(p=>p.id===id)
  let last='',firstMissing
  console.log(id)
  for(const f of r.frames) {
    const b=f.beliefs[i], t=f.tick, d=r.requests[t][i]
    const key=[b.announced?'restart':!b.ball?'missing':b.ball.age?'stale':'seen',d.action,Number(d.swing.toFixed(1)),d.chosenAt??'-'].join(' ')
    if(!b.ball) firstMissing??=t
    if ((key!==last && (id==='home-6'? t>=300 : t>=52 && t<=230))||[121,161,170,203,210,213,218,292,355].includes(t)) console.log(t,key, b.ball?.age, 'visible', b.visibleRivals.join(','))
    last=key
  }
  console.log('firstMissing',firstMissing)
}

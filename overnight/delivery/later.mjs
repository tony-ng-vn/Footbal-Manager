import assert from 'node:assert/strict'
import { readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const d=fileURLToPath(new URL('.',import.meta.url))
const harness=process.argv[2]??'research/phase1/delivery'
const local=name=>import(pathToFileURL(resolve(harness,name+'.mjs')).href)
const {read,arms}=await local('tape')
const {score,deliberate}=await local('outcomes')
const totals={}
const blank=()=>({n:0,foot:0,lostFoot:0,kept:0,regain:0,remainder:0,otherLoss:0,loss:0,
  rival:0,returned4:0,returned:0,repeat:0,contest:0,dead:0,unknown:0})
const next=('folder,file,pass_event,passer,opponent_event,opponent,opponent_s,next_event,next_player,next_s,outcome').split(',')
const lines=[next.join(',')]
for (const folder of ['openings','final-0','final-1','final-2','final-3']) {
  for (const file of readdirSync(join(d,folder)).filter(f=>f.endsWith('.json.gz')).sort()) {
    const t=read(join(d,folder,file))
    assert(t.until>=t.seconds+6)
    // Permit the next action to be inside follow-up, but never add it as an attempt.
    const all=score({...t,seconds:t.until},6,deliberate)
    const trace=new Map(all.map(r=>[r.index,r]))
    for (const p of t.rows) {
      const act=p.act
      const tag=(t.opponent==='stock'?'openings':t.opponent)
      const keys=[tag+'/all/'+t.arm,tag+'/'+p.team+'/'+t.arm]
      if (tag!=='openings') keys.push('confirmation/all/all')
      const lost=act.side==='opp'
      let outcome,returned4=false
      if(lost) {
        assert.equal(typeof act.index,'number')
        const q=trace.get(act.index)
        assert(q && q.team!==p.team)
        const end=p.time+6+1e-9
        const before=q.act.time<=end
        assert(t.until+1e-9>=p.time+6)
        outcome=before ? q.act.side==='opp'?'returned':q.act.side==='contest'?'contest':'repeat'
          :q.stop?.time<=end?'dead':'unknown'
        returned4=outcome==='returned' && q.act.time<=p.time+4+1e-9
        if(before) {
          assert(q.act.time>act.time+1e-9)
          assert(['opp','mate','self','joint','contest'].includes(q.act.side))
        }
        const rec=[folder,file,p.index,p.player,act.index,act.player,act.time,
          before?(q.act.index??q.act.indices.join(' ')):'',before?q.act.player:'',before?q.act.time:'',outcome]
        lines.push(rec.join(','))
      }
      for (const key of keys) {
        const r=totals[key]??=blank()
        r.n++
        if (p.foot.side==='opp') {
          r.foot++
          if (p.loss) r.lostFoot++
          else if (p.regain) r.regain++
          else if (['self','mate','joint'].includes(act.side)) r.kept++
          else r.remainder++
        } else if(p.loss) r.otherLoss++
        if (p.loss) r.loss++
        if(lost) {
          r.rival++
          r[outcome]++
          if(returned4)r.returned4++
        }
      }
    }
  }
}
for(const r of Object.values(totals)) {
  assert.equal(r.foot,r.lostFoot+r.kept+r.regain+r.remainder)
  assert.equal(r.loss,r.lostFoot+r.otherLoss)
  assert.equal(r.rival,r.returned+r.repeat+r.contest+r.dead+r.unknown)
}
assert.equal(totals['confirmation/all/all'].rival,305)
assert.equal(totals['confirmation/all/all'].loss,307)
const text=['# Interceptions before and after an opponent acts','',
  'This [descriptive extension](LATER.md) adds no starts and changes no pass label.',
  'The six historical starts are pooled over both teams.',
  'The confirmation rows use the same 16 seeds for both opponents.',
  'Home is the unchanged possession team.',
  'See [opponent actions and the next play](later.csv) for the individual event indices.',
  '',
  '## First contact and loss','',
  'The first four counts after Opp foot partition all opponent-first contacts.',
  'Held is our next action before any settled interception.',
  'Regain requires an opponent control followed by our deliberate play.',
  'Rest includes unresolved cases and awards to the passing team.',
  'Other loss starts with any other foot outcome.',
  'Overall loss equals Lost at foot plus Other loss.',
  'Lost at foot means a loss at the primary endpoint among opponent-first contacts.','']
const keys=[]
for(const o of ['openings','low','equal'])for(const t of o==='openings'?['all']:['0','1'])for(const a of arms)keys.push(o+'/'+t+'/'+a)
keys.push('confirmation/all/all')
function table(labels,fields){
  text.push('| Sample | '+labels+' |','| --- | '+'--- | '.repeat(fields.length).trim())
  for (const key of keys) {
    const v=totals[key]
    const name=key.replace('/0/',' / home / ').replace('/1/',' / away / ').replaceAll('/all/',' / both teams / ')
    text.push('| '+name+' | '+fields.map(k=>v[k]).join(' | ')+' |')
  }
}
table('Releases | Opp foot | Lost at foot | Held | Regain | Rest | Other loss | Overall loss',
 ['n','foot','lostFoot','kept','regain','remainder','otherLoss','loss'])
text.push('','## One further deliberate action','',
 'Here an opponent has already played the next ball within four seconds.',
 'The next action must happen by six seconds from the original pass.',
 'Back by 4 s is a subset of Back by 6 s.',
 'Again means another opponent action, by the same or a different opponent.',
 'Dead includes whistles before a new action.',
 'Unknown means no second action or whistle by the deadline.',
 'These repeats and recoveries are descriptive and overlap later passes.','')
table('Opp action | Back by 4 s | Back by 6 s | Again | Contest | Dead | Unknown',
 ['rival','returned4','returned','repeat','contest','dead','unknown'])
writeFileSync(join(d,'later.csv'),lines.join('\n')+'\n')
writeFileSync(join(d,'AFTER.md'),text.join('\n')+'\n')
console.log(totals['confirmation/all/all'])

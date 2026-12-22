// Independent second calculation, with the same real second five seconds.
// The envelope is a retrospective diagnostic: access to force defines the
// grouping, so it would be invalid as an estimator for unsensed contacts.
export function compareForce(files) {
  function rows(name) {
    const lines = files[name].trim().split(/\r?\n/)
    return {names: lines[name.endsWith('.trc') ? 3 : 5].trim().split(/\s+/),
      numbers: lines.slice(6).map(row => row.trim().split(/\s+/).map(Number))}
  }
  const m = rows('subject02_running.trc'), f = rows('subject02_running_grf.mot')
  if(m.numbers.length !== 600 || f.numbers.length !== 601) throw Error('wrong length')
  const count = list => list.reduce((a,b) => a+Number(b),0)
  const runs = b => Array.from(b.map(Number).join('').matchAll(/1+/g), a => [a.index, a.index+a[0].length-1])
  const complete = ([s,e]) => s>0 && e<299
  const report = []
  for(const [side,idx,chan] of [['R',[15,18,34,35],25],['L',[19,22,36,37],31]]) {
    const columns = idx.map((j,col) => {
      if (m.names[j+2] !== side+'.'+['Heel','Toe.Tip','Toe.Lat','Toe.Med'][col]) throw Error('marker id')
      const a = m.numbers.map(k => k[j*3+3])
      if(!a.every(Number.isFinite)) throw Error('height')
      const lo = a.slice(0,300).sort((u,v)=>u-v)[Math.ceil(300*.05)-1]
      return a.slice(300).map(y => y-lo)
    })
    if(f.names[chan] !== (side === 'R' ? '' : '1_')+'ground_force_vy') throw Error('force id')
    const F = f.numbers.slice(300,600).map((row,i) => {
      if (row[0] !== m.numbers[i+300][1] || !Number.isFinite(row[chan])) throw Error('force or time')
      return row[chan]
    })
    const support = F.map(n => n>=50)
    const stances = runs(support).filter(complete)
    for(const edge of [3,10]){
      const flags = F.map((_,i) => columns.some(a => a[i]<=edge))
      const lows = runs(flags)
      const agree = F.map((v,i) => (support[i]?2:0)+(flags[i]?1:0))
      const total = count(F.map((v,i)=>support[i] ? v : 0))
      const missed = count(F.map((v,i)=>agree[i]===2 ? v : 0))
      const data = stances.map(([s,e]) => {
        const spans = lows.filter(([l,r]) => l<=e && r>=s)
        if(!spans.length) return {start:300+s,end:300+e,fragments:0}
        const left = spans[0][0], right = spans.at(-1)[1]
        const unique = spans.length===1 && complete(spans[0]) && stances.filter(([x,y])=>y>=left && x<=right).length===1
        return {start:300+s,end:300+e,fragments:spans.length,unique,
          dStart:left-s,dEnd:right-e,insideHoles:count(flags.slice(left,right+1).map(t=>!t))}
      })
      report.push({side,edge,total,missed,confusion_tn_fp_fn_tp:[0,1,2,3].map(a=>agree.filter(b=>b===a).length),data})
    }
  }
  for(const edge of [3,10]){
    const relevant = report.filter(r => r.edge===edge)
    const missedShare = count(relevant.map(r => r.missed)) / count(relevant.map(r => r.total))
    const unique = relevant.flatMap(r=>r.data).filter(row => row.unique).length
    const confusion = [0,1,2,3].map(a=>count(relevant.map(r=>r.confusion_tn_fp_fn_tp[a])))
    if (edge===3 && (confusion.join()!=='366,18,71,145' || unique!==0 || Math.abs(missedShare-.33326)>.000005)) throw Error('3 mm')
    if (edge===10 && (confusion.join()!=='352,32,1,215' || unique!==12 || Math.abs(missedShare-.00552)>.000005)) throw Error('10 mm')
  }
  return report
}
if(import.meta.main){
  const {readFile} = await import('node:fs/promises')
  const {createHash} = await import('node:crypto')
  const assert = (await import('node:assert/strict')).default
  const pin = JSON.parse(await readFile(new URL('force-source.json',import.meta.url)))
  const digests = JSON.parse(await readFile(new URL('force-summary.json',import.meta.url))).files
  const source = {}
  assert.equal(pin.repo,'opensim-org/opensim-models')
  assert.equal(pin.commit,'d9b05d470b1a481c222372c85b75772faf8f7792')
  for (const name of ['subject02_running.trc','subject02_running_grf.mot']){
    const res=await fetch('https://raw.githubusercontent.com/opensim-org/opensim-models/'+pin.commit+'/Pipelines/Hamner/'+name,
      {signal:AbortSignal.timeout(8000),redirect:'error'})
    assert.equal(res.status,200)
    const b=Buffer.from(await res.arrayBuffer())
    assert.equal(createHash('sha256').update(b).digest('hex'),digests[name].sha256)
    source[name]=b.toString('utf8')
  }
  const check=compareForce(source)
  assert.deepEqual(check,JSON.parse(await readFile(new URL('force-diagnostic.json',import.meta.url))))
  console.log("Matched 4 tables, 14 interrupted low intervals under sustained force, 12 intact matches at 10 mm.")
}

import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const path=process.cwd()+'/'+process.env.M
const {camera,drawPitch}=await import(path+'/pitch.mjs')
const {openPlay}=await import(path+'/playback.mjs')
const html=readFileSync(process.env.O+'/One instruction.html','utf8')
const hash=createHash('sha256').update(html).digest('hex')
assert.equal(hash,JSON.parse(readFileSync(process.env.O+'/evidence.json')).html)
const clips=JSON.parse(html.split('<script id="recording" type="application/json">')[1].split('</script>')[0]).map(openPlay)
const result={html:hash,scope:'SVG geometry and labels. Dimensions are inputs. No browser layout measurement.',
  smallestWidth:142,largestWidth:566,dimensions:0,primary:0,contacts:0,missingMarkers:0,missingLabels:0,examples:[]}
for(let w=142;w<=566;w++){
  const natural=w<323? Math.round(Math.min(240,Math.max(177,(w*2+35)*.51))) : w<383?222:Math.round(Math.max(235,w*.5))
  const sizes=new Set(w>=457?[natural,200,223,248,331]:[natural])
  for(const h of sizes){
    result.dimensions++
    for(const [caseIndex,c] of clips.entries()) for(const [plan,s] of c.sides.entries()){
      function check(t,kind,ids,labels){
        const svg=drawPitch(c,s,t,'focus',w,h,camera(c,t,'focus',w,h))
        result[kind]++
        const fail=(feature,v)=>{
          result[feature]++
          if(result.examples.length<12) result.examples.push({v,w,h,t,caseIndex,plan,feature})
        }
        for(const id of ids) if(!svg.includes('data-runner="'+id+'"')) fail('missingMarkers',id)
        for(const name of labels) if(!svg.includes(name)) fail('missingLabels',name)
      }
      if(caseIndex===0) check(c.choice,'primary',[c.actor,c.nearest.id],
        ['>Sol</text>','>Dale</text>',w<285?(plan?'>H8</text>':'>H2</text>'):(plan?'H8 Beck</text>':'H2 Reed</text>')])
      for(const e of s.contacts.filter(e=>e.decisionTick>=c.first.intent).slice(0,2)){
        const name=c.roster.find(r=>r.id===e.player).name.split(' ').at(-1)
        check(e.time,'contacts',[e.player],['>'+name+'</text>'])
      }
    }
  }
}
console.log(JSON.stringify(result,null,2))
assert.equal(result.missingMarkers+result.missingLabels,0)

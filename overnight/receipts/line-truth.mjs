// Forecast horizon measurement. No change to the checkout or to production decisions.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {execFileSync} from 'node:child_process'
const root=process.cwd(),d=fileURLToPath(new URL('.',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const head='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),head)
assert.equal(git('diff','--name-only','HEAD','--','src'),'src/eleven/decisions.ts')
assert.equal(git('ls-files','--others','--exclude-standard','src'),'')
const p=d+'../line/decision.patch'
assert.equal(sha(readFileSync(p)),'ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87')
assert.equal(sha(readFileSync(root+'/src/eleven/decisions.ts')),'21a0d8be39919d7a858f3195fb6b52a7e27b178a694a3ae919dccfc98b94d4c3')
git('apply','--reverse','--check',p)
// Examine the exact checked-in candidate, leaving its internal helper unmodified.
const url=pathToFileURL(root+'/src/eleven/decisions.ts').href
registerHooks({load(s,ctx,next){
  const a=next(s,ctx)
  if(s!==url)return a
  return {...a,source:readFileSync(fileURLToPath(s),'utf8')+'\nexport {beyondShape as subject}\n'}
}})
const {subject}=await import(url)
const controls=JSON.parse(readFileSync(0,'utf8'))
const replies=[]
for(const {line:l,planLine:b,slide:m,forward:f,adjustment:a,depth:d,front:F,half:h} of controls){
 assert.ok([l,b,m,f,d,F,h].every(Number.isFinite)&&l>=Math.max(0,f)&&l<=h)
 const adjusted=typeof a==='number'?a:(1-a.release)*a.weight*h*(a.backs.reduce((x,y)=>x+y,0)/a.backs.length-a.slot)
 const raw=d*h+(m*f+b)+adjusted
 const r=d>0?raw-d*Math.max(0,h-Math.max(0,l-1-m*f-b)/F):raw
 const ordinary=r>l-1
 const actual=d<0?ordinary:subject(l,b,m,f,a,d,F,h)
 const canAdvance=typeof a==='number'?a>0:a.backs.some(x=>x>a.slot)
 const lean1=ordinary&&!(d>0&&!canAdvance&&l-1+1===l&&m*f<l-1-b)
 const lean2=ordinary&&!(d>0&&!canAdvance&&b+1-1===b&&m*f<l-(b+1))
 replies.push([ordinary,lean1,lean2,actual])
}
process.stdout.write(JSON.stringify(replies))

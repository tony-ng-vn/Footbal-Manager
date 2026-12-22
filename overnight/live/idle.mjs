// Unit harness for the page's event handlers with no renderer. No browser,
// layout or graphics evidence is claimed here. Exercise the submitted JS.
import { readFileSync } from 'node:fs'
import { webcrypto } from 'node:crypto'
import assert from 'node:assert/strict'
const page=readFileSync(process.argv[2],'utf8')
const script=page.split('<script type="module">')[1].split('</script>')[0]
const nodes=new Map(), frames=new Map(), errors=[]
let count=0
class Element {
  constructor(id='') {
    this.id=id
    this.values=new Map()
    this.children=[]
    this.validity={valid:true}
    this.dataset=new Proxy({},{set:(obj,key,value)=>Reflect.set(obj,key,String(value))})
    this.style={setProperty(){}}
    this.classList={toggle(){}}
    this.value='0'
  }
  append(...items) {this.children.push(...items)}
  replaceChildren() {this.children=[]}
  add() {}
  setAttribute(k,v) {this.values.set(k,String(v))}
  getAttribute(k) {return this.values.get(k)??null}
  getContext(){return null}
  addEventListener(){}
  checkValidity(){return true}
  scrollIntoView(){}
  get valueAsNumber(){return Number(this.value)}
}
for (const tag of page.split('<script')[0].matchAll(/<[^>]*?\bid="([^"]+)"[^>]*>/g)) {
 const id=tag[1], node=new Element(id)
 assert.ok(!nodes.has(id))
 for(const match of tag[0].matchAll(/([\w-]+)="([^"]*)"/g)) {
    node.setAttribute(match[1],match[2]); node[match[1]]=match[2]
 }
 nodes.set(id,node)
}
const get=id=>{assert.ok(nodes.has(id),'Missing '+id);return nodes.get(id)}
get('speed').value='.5'
Object.assign(globalThis,{
  document:{getElementById:get,createElement:()=>new Element(),addEventListener(){},hidden:false},
  window:{addEventListener(){}},Option:class{},ResizeObserver:class{observe(){}},
  matchMedia:()=>({matches:false}),
  requestAnimationFrame:cb=>{frames.set(++count,cb);return count},cancelAnimationFrame:id=>frames.delete(id)
})
const old=console.error
console.error=(...a)=>errors.push(String(a[0]))
await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64')).catch(e=>{throw Error('module import failed: '+e.message)})
await new Promise(resolve=>setImmediate(resolve))
console.error=old
assert.deepEqual(errors,[])
assert.equal(get('status').getAttribute('role'),'alert')
assert.match(get('status').textContent,/WebGL 2/)
assert.equal(get('lab').dataset.state,'paused')
assert.equal(frames.size,0)
const proof=JSON.parse(readFileSync(process.env.L+'/evidence/proof.json'))
const report=window.duelEvidence
const audit=async key=>{
 const {clip,readings}=report()
 const digest=async v=>Buffer.from(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))).toString('hex')
 assert.equal(await digest(clip),proof[key].prefix,key)
 assert.equal(await digest(readings),proof[key].skin,key+' shoe')
 assert.doesNotMatch(get('report').innerHTML,/undefined|NaN|Infinity/)
 assert.equal(get('signature').textContent.split(' ')[0],String(clip.input.seed))
 console.log(key,get('lab').dataset.state,report().clock,get('trialNote').textContent,get('signature').textContent)
}
const select=(id,v)=>{const node=get(id);node.value=String(v);(node.oninput??node.onchange)({target:node})}
const click=id=>get(id).onclick()
const run=()=>{
 get('setup').onsubmit({preventDefault(){}})
 assert.equal(frames.size,1)
 assert.equal(get('inputs').disabled,true)
 assert.equal(report().clock,0)
 click('play')
 assert.equal(frames.size,0)
 assert.equal(get('inputs').disabled,false)
}
await audit('original')
assert.equal(report().clock,proof.original.contacts[0][3])
for(let k=1;k<=37;k++)select('lead',k)
assert.equal(get('preview').dataset.dirty,'true')
assert.equal(report().serial,0)
await audit('original')
run(); await audit('offset')
select('seek',.67);click('base');assert.equal(report().clock,.67);await audit('original')
click('trial');assert.equal(report().clock,.67);await audit('offset')
click('reset');await audit('original')
click('restore');await audit('offset')
run();await audit('offset')
click('left');run();await audit('mirror')
select('cm',0);run();await audit('left')
click('stride');run();await audit('leftStride')
click('right');run();await audit('stride')
click('active');click('half');run();await audit('half')
select('percent',-17.3);run();await audit('shift')
select('percent',17.3);run();await audit('bounds')
select('phase',0);select('lead',-150);run();await audit('clash')
select('lead',0);select('opening',9882001);run();await audit('noTouch')
select('opening',9882003);run();await audit('miss')
select('opening',9868816);run();await audit('residual')
select('seek',2)
assert.equal(report().clock,proof.residual.until)
assert.equal(report().clip.hits.length,1)
assert.ok(!get('cues').children.some(n=>Number(n.dataset.t)>proof.residual.until))
click('stride');run();await audit('safeStride')
click('base');await audit('residual')
console.log('No graphics requested. Status:',get('status').textContent,'Idle callbacks',frames.size)

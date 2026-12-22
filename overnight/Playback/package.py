from prepare import *
import html,base64,gzip
from copy import deepcopy
encode=lambda b:base64.b64encode(b).decode('ascii')
uri=lambda path,mime:'data:'+mime+';base64,'+encode(path.read_bytes())
def labs():
 keys={f[k][1] for f in guide['films'] for k in ('action','extra') if k in f}|{item[1] for item in guide['links']}
 assert keys=={n for n in original["files"] if n.endswith('.html')} and len(keys)==19
 for k in sorted(keys):
  doc=(root/k).read_bytes()
  if k=='Shot map.html':
   note=(root/'receipts/shot-map-notes.md').read_text()
   assert 'href="receipts/shot-map-notes.md"' in doc.decode()
   doc=doc.decode().replace('href="receipts/shot-map-notes.md"','href="#embedded-record" onclick="document.getElementById(\'embedded-record\').open=true"').replace('</main>','<details id="embedded-record"><summary>Experiment record</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+html.escape(note)+'</pre></details></main>',1).encode()
  yield k,doc
def make_view(tag,folder,full=False,fixture=None):
 validate()
 manifest=json.loads((here/folder/'verify.json').read_bytes())
 spec=deepcopy(guide)
 spec['inline']=not full
 if not full:
  del spec['links']
  spec.pop('foot',None)
 else:
  allpages=dict(labs())
  alias="candidate/Player Lab - Original.html";link="watch/Player Lab.html"
  assert allpages.pop(alias)==allpages[link]
  for f in spec['films']:
   for field in ['action','extra']:
    if f.get(field) and f[field][1]==alias:f[field][1]=link
  spec['labs']={k:encode(gzip.compress(doc,compresslevel=7,mtime=0)) for k,doc in allpages.items()}
 for f in spec['films']:
  clip=here/folder/(f['id']+'.mp4')
  assert sha(clip)==manifest[f['id']]['sha256']
  f['movie']=uri(clip,'video/mp4')
  f['img']=uri(root/f['img'],'image/jpeg')
  if not full:
   f.pop('action',None);f.pop('extra',None)
   f['look']=f['look'].replace('In the interactive replay, choose Red 9, Challenge, then Next event twice. ','During the challenge, follow Red 9. ')
 template=(here/'screen.html').read_text()
 if full:
  template=template.replace('/*local-style*/',(here/'labs.css').read_text()).replace('<!--local-section-->',(here/'labs.html').read_text()).replace('/*local-logic*/',(here/'labs.js').read_text())
 if fixture:
  template=template.replace('</body>','<script>\n'+fixture+'\n</script>\n</body>')
 raw=json.dumps(spec,separators=(',',':'),ensure_ascii=True).replace('<','\\u003c')
 page=template.replace('__MOTION__',raw)
 target=here/(tag+'.html')
 if target.exists():assert target.read_text()==page,target
 else:
  with target.open('x') as o:o.write(page)
 print(tag,len(page),'bytes',len(spec['films']),'films',len(spec.get('labs',{})),'labs')
if __name__=='__main__':make_view(sys.argv[1],sys.argv[2],len(sys.argv)>3 and sys.argv[3]=='full')

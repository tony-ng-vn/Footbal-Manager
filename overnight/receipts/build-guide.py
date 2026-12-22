"""Assemble the local viewing guide. No game, server, rendering or video encoding."""
from pathlib import Path
from hashlib import sha256
import html,json,os,sys
D=Path(__file__).resolve().parent
P=D.parent
def read(f):return json.loads((P/f).read_bytes())
def sha(p):return sha256(p.read_bytes()).hexdigest()
def tested(film,props):
 meta=read(film.pop('check'))
 assert meta['hardwareDecode'] and meta['decoded']==meta['presentationTimesChecked']
 assert meta['framePeriodMs']==50
 assert meta['decoded']==int(film['seconds']*20)
 for t,label in film['cues']:
  assert t*20< meta['decoded'] and t>=0 and abs(t*20-round(t*20))<1e-6
 for tag in ['img','movie']:
  props.add(film[tag])
 for tag in ['action','extra']:
  if tag in film:props.add(film[tag][1])
 return film
def build(live=False,combined=False,alignment=False):
 # Additional launchers require a separate verification step before use.
 assert not combined and not alignment
 front={'action':['Open the two-player replay','duel/First touch.html']}
 if live:
  front={'action':['Change the starting conditions','live/Play the duel.html'],'extra':front['action']}
 raw=[
  dict(tab='Duel',title='Who gets the first touch?',scope='Two-player experiment',
    intro='Blue makes the same run in both views. On the left, red swings at the pass. On the right, he keeps running.',
    seconds=14,movie='duel/First touch.mp4',img='duel/stills/Interception.jpg',
    alt='Two views of the same play. Red swings on the left and stays in stride on the right.',
    metric='86 ms earlier',story='On the left, red intercepts the pass just before blue would reach it. Blue follows through and misses the redirected ball.',
    look='Follow the ball on the right. Blue gets there first, then red deflects it in a normal stride. The slow replay starts two seconds in.',
    caveat='At the interception, the simulated toe touches while the visible shoe is still 11 mm away. Both players run on fixed lines. A touch alone does not establish control.',
    cues=[[0,'Both runs'],[2,'Slow replay'],[7.65,'Red touches'],[8.55,'Blue in the other run']],
    check='duel/evidence/movie-check.json',**front),
  dict(tab='Running kick',title='Does the player really miss?',scope='One-player experiment',
    intro='The same leg motion meets one delivery and misses a ball sent a metre wider.',
    seconds=13.6,movie='skinned/Two-foot lab.mp4',img='skinned/stills/moving-strike.jpg',
    alt='The footballer approaches the ball in two independent runs.',
    metric='82 cm wide',story='The swinging boot misses the wider delivery. On the successful run, the player travels another 1.40 m in half a second.',
    look='Compare the two balls, then watch the supporting foot in slow motion. The second half of the film switches the kicking leg.',
    caveat='The supporting shoe moves roughly nine centimetres despite a fixed plant, mostly after the strike. The ball cannot yet knock this runner off balance.',
    cues=[[.75,'Right foot'],[4.6,'Slow strike'],[7.55,'Left foot'],[12.1,'Other toe']],
    action=['Try both feet','skinned/Two-foot lab.html'],extra=['Inspect foot paths','feet/follow-through/inspection.html'],
    check='skinned/evidence/movie-check.json'),
  dict(tab='11v11',title='Can the team keep the ball?',scope='Original match / 2201',
    intro='The opening of the full match as it ran on the reviewed branch. This is the starting point for the experiments.',
    seconds=12.25,movie='watch/Player Lab - Baseline.mp4',img='watch/baseline-touch.jpg',
    alt='The first receiving player under pressure in the original eleven-a-side match.',
    metric='8.19 to 1.30 m',story='Home 10 closes that gap while the pass travels. Away 6 receives it and passes to Away 9. Home 10 then wins the ball.',
    look='Watch Home 10 before the first touch. Then follow Away 9 past the next touch and look for the moment the ball gets away.',
    caveat='The match uses one contact point per player. The displayed feet are reconstructed for viewing, so this film cannot verify which real foot applied force.',
    cues=[[0,'Start'],[3,'First touch'],[5.45,'Next touch'],[8.25,'Close view']],
    action=['Follow the match player','watch/Player Lab.html'],extra=['Trace another pass','The pass to 7.html'],
    check='watch/movie-check.json')]
 data=dict(links=[
    ['Where does number 7 go?','The pass to 7.html','Step through the actual pass and see how the receiver changes direction.'],
    ['Can the body recover?','body/replay.html','Compare a saved push, a miss and a fall on the separate physics model.'],
    ['Check the evidence','MORNING.md','Read what changed, what failed and which claims survived.']],
    foot='Local experiments on the reviewed game at fa0d8af. The two-foot controller is still separate from the 11v11 engine. For playback, keep this folder together. Open one experiment at a time and close its tab when done.')
 files=set()
 if not (P/'MORNING.md').exists():
  data['links'][-1]=['Inspect the movement test','receipts/space-notes.md','Compare the original receptions with two tracked games.']
 for title,url,desc in data['links']:files.add(url)
 data['films']=[tested(r,files) for r in raw]
 files.update(['duel/evidence/movie-check.json','skinned/evidence/movie-check.json','watch/movie-check.json'])
 for f in files:assert (P/f).is_file() and (P/f).resolve().is_relative_to(P),f
 mk=lambda p:'<img src="'+html.escape(p)+'" alt="">'
 t=(D/'viewing-guide.html').read_text()
 assert t.count('__GUIDE__')==1 and t.count('__POSTERS__')==1
 page=t.replace('__GUIDE__',json.dumps(data,ensure_ascii=True,separators=(',',':'))).replace('__POSTERS__',''.join(mk(f['img']) for f in raw))
 assert page.isascii()
 return page,dict(files={f:sha(P/f) for f in sorted(files)},guide=sha256(page.encode()).hexdigest())
if __name__=='__main__':
 tag=sys.argv[1]
 assert tag.isdigit()
 content,manifest=build(live='--live' in sys.argv)
 out=D/('guide-'+tag+'.json')
 dst=P/'Start here.html'
 if '--check' in sys.argv:
  assert manifest==json.loads(out.read_bytes()) and content==dst.read_text()
 else:
  assert not out.exists()
  if dst.exists():
   prev=json.loads((D/('guide-'+str(int(tag)-1)+'.json')).read_bytes())
   assert sha(dst)==prev['guide'] and not dst.is_symlink()
  tmp=D/('guide-'+tag+'.part')
  with tmp.open('x') as f:f.write(content)
  with out.open('x') as f:json.dump(manifest,f,indent=2)
  os.replace(tmp,dst)
 print(manifest['guide'][:14],len(content),len(manifest['files']))

"""Assemble the local viewing guide. No game, server, rendering or video encoding."""
from pathlib import Path
from hashlib import sha256
import html,json,os,sys
D=Path(__file__).resolve().parent
P=D.parent
def read(f):return json.loads((P/f).read_bytes())
def sha(p):return sha256(p.read_bytes()).hexdigest()
def tested(film,props):
 props.add(film['check'])
 meta=read(film.pop('check'))
 assert meta['hardwareDecode'] and meta['decoded']==meta['presentationTimesChecked']
 assert meta.get('wrong',0)==meta.get('wrongCells',0)==0
 assert meta['framePeriodMs']==50
 assert meta['decoded']==int(film['seconds']*20)
 for t,label in film['cues']:
  assert t*20< meta['decoded'] and t>=0 and abs(t*20-round(t*20))<1e-6
 for tag in ['img','movie']:
  props.add(film[tag])
 for tag in ['action','extra']:
  if tag in film:props.add(film[tag][1])
 return film
def build(tag):
 front={'action':['Open the two-player replay','duel/First touch.html']}
 if True:
  front={'action':['Change the starting conditions','live/Play the duel.html'],'extra':front['action']}
 raw=[
  dict(tab='Interception',title='Who gets the first touch?',scope='Two-player experiment',
    intro='Blue makes the same run in both views. On the left, red swings at the pass. On the right, he keeps running.',
    seconds=14,movie='duel/First touch.mp4',img='duel/stills/Interception.jpg',
    alt='Two views of the same play. Red swings on the left and stays in stride on the right.',
    metric='86 ms earlier',story='On the left, red intercepts the pass just before blue would reach it. Blue follows through and misses the redirected ball.',
    look='Follow the ball on the right. Blue gets there first, then red deflects it in a normal stride. The slow replay starts two seconds in.',
    caveat='At the interception, the simulated toe touches while the visible shoe is still 11 mm away. Both players run on fixed lines. A touch alone does not establish control.',
    cues=[[0,'Both runs'],[2,'Slow replay'],[7.65,'Red touches'],[8.55,'Blue in the other run']],
    check='duel/evidence/movie-check.json',**front),
  dict(tab='Run and kick',title='Does the player really miss?',scope='One-player experiment',
    intro='The same leg motion meets one delivery and misses a ball sent a metre wider.',
    seconds=13.6,movie='skinned/Two-foot lab.mp4',img='skinned/stills/moving-strike.jpg',
    alt='The footballer approaches the ball in two independent runs.',
    metric='82 cm wide',story='The swinging boot misses the wider delivery. On the successful run, the player travels another 1.40 m in half a second.',
    look='Compare the two balls, then watch the supporting foot in slow motion. The second half of the film switches the kicking leg.',
    caveat='The supporting shoe moves roughly nine centimetres despite a fixed plant, mostly after the strike. The ball cannot yet knock this runner off balance.',
    cues=[[.75,'Right foot'],[4.6,'Slow strike'],[7.55,'Left foot'],[12.1,'Other toe']],
    action=['Try both feet','skinned/Two-foot lab.html'],extra=['Inspect foot paths','feet/follow-through/inspection.html'],
    check='skinned/evidence/movie-check.json'),
  dict(tab='Original',title='Can the team keep the ball?',scope='Original match / 2201',
    intro='The opening of the full match as it ran on the reviewed branch. This is the starting point for the experiments.',
    seconds=12.25,movie='watch/Player Lab - Baseline.mp4',img='watch/baseline-touch.jpg',
    alt='The first receiving player under pressure in the original eleven-a-side match.',
    metric='8.19 to 1.30 m',story='Home 10 closes that gap while the pass travels. Away 6 receives it and passes to Away 9. Home 10 then wins the ball.',
    look='Watch Home 10 before the first touch. Then follow Away 9 past the next touch and look for the moment the ball gets away.',
    caveat='The match uses one contact point per player. The displayed feet are reconstructed for viewing, so this film cannot verify which real foot applied force.',
    cues=[[0,'Start'],[3,'First touch'],[5.45,'Next touch'],[8.25,'Close view']],
    action=['Follow the match player','watch/Player Lab.html'],extra=['Trace another pass','The pass to 7.html'],
    check='watch/movie-check.json')]
 for id,f in zip(('duel','kick','stock'),raw):f['id']=id
 candidate=dict(id='match',tab='Match player',title='Can Red 9 keep the ball?',scope='11v11 / Corrected match / 2201',
    intro='Follow the pass from Red 6 to Red 9. Watch Blue 10 close in as the receiver turns.',
    seconds=12.25,movie='candidate/Player Lab.mp4',img='candidate/browser1-watch.jpg',
    alt='Red 6 receives a pass with Blue 10 closing from behind.',
    metric='0.45 s',story='At the challenge, Red 9 is chasing a ball he last saw nearly half a second ago. Blue 10 is less than a metre away.',
    look='Watch at full speed first. In the interactive replay, choose Red 9, Challenge, then Next event twice. Blue 10 strikes, touches again and gains control.',
    caveat='Two contacts sit 8.3 ms apart in the same film frame. Each match player still has one contact point. The display estimates the foot.',
    cues=[[3,'Red 6 receives'],[5.45,'Red 9 receives'],[7.6,'Challenge'],[9.8,'Slow replay']],
    action=['Inspect either player','candidate/Player Lab.html'],extra=['Open the original lab','candidate/Player Lab - Original.html'],check='candidate/decoded.json')
 stance=dict(id='stance',tab='Footwork',title='Did the shoe touch the ball?',scope='Single runner / Two presentations',
    intro='Both players follow the same recorded run. Only the way the legs are drawn changes.',
    seconds=16.5,movie='skinned/release/Stance.mp4',img='skinned/release/film/check-301.jpg',wide=True,
    alt='A close view of two versions of a boot and ball at the same instant.',
    metric='10.5 mm gap',story='At 15.05 seconds the ball reacts on both sides. The shoe on the left overlaps the ball by 11 mm. You can see daylight on the right.',
    look='Compare the back of the standing shoe at 6.10 seconds. Then watch the other toe as the ball gets away.',
    caveat='Changing the visible movement cannot change the recorded hit. A raised heel alone cannot tell us how much weight that foot supports.',
    cues=[[.75,'Right kick'],[6.10,'Support heel'],[11.90,'Wide miss'],[15.05,'Visible gap']],
    action=['Inspect the two poses','skinned/release/Stance.html'],check='skinned/release/film/decoded.json')
 relay=dict(id='turn',tab='First time',title='Can you pass before settling the ball?',scope='11v11 / Earlier experiment',
    intro='Two receivers try to play their next pass early. Compare the ordinary play and the attempted change on the same clock.',
    seconds=22.6,movie='watch/relay/First time.mp4',img='watch/relay/sample-128.jpg',
    alt='Red 5 gets to the first-time pass in a trial from the original match version.',
    metric='11 new losses',story='The experiment redirected nine of 218 eligible passes. It also added 11 immediate losses and prevented only two. We kept the original rule.',
    look='Red 3 turns the pass through 124 degrees. Blue 6 starts to kick, pulls out, misses and touches the ball later under pressure.',
    caveat='The receiving decision changed on the original engine. This trial and the corrected match run separately.',
    cues=[[3.95,'Red trial'],[7.90,'Red replay'],[14.55,'Blue trial'],[18.60,'Blue replay']],
    action=['Compare each attempt','watch/relay/First time.html'],check='watch/relay/decoded1.json')
 raw=[candidate,raw[0],raw[1],stance,relay,raw[2]]
 data=dict(links=[
    ['Move one decision','One decision later.html','Compare two versions of a short passage, one decision at a time.'],
    ['Track number 7','The pass to 7.html','Follow the same pass from the sideline and the receiving player.'],
    ['Recover after contact','body/replay.html','Compare a saved push, a miss and a fall on the separate physics model.']],
    foot='Local experiments on fa0d8af. Match decisions, two-foot drills and balance tests are separate. Only the first film uses the three corrections together. Keep this folder together. The movies are silent. The 3D labs use hardware WebGL 2.')
 files=set()
 if int(tag)>4:
  updates=read('receipts/library-'+str(tag)+'.json')
  for change in updates.get('links',[]):data['links'].insert(0,change)
  for n,links in updates.get('films',{}).items():
   film=next(f for f in raw if f['id']==n)
   for k,l in links.items():
    assert k in ('action','extra') and len(l)==2
    film[k]=l
 for title,url,desc in data['links']:files.add(url)
 data['films']=[tested(r,files) for r in raw]
 files.update(['duel/evidence/movie-check.json','skinned/evidence/movie-check.json','watch/movie-check.json'])
 for f in files:assert (P/f).is_file() and (P/f).resolve().is_relative_to(P),f
 mk=lambda p:'<img src="'+html.escape(p)+'" alt="">'
 t=(D/'library.html').read_text()
 assert t.count('__GUIDE__')==1 and t.count('__POSTERS__')==1
 assert len(raw)==6 and len(set(f['id'] for f in raw))==6
 alt='Open a silent clip directly. '+' '.join('<a href="'+html.escape(f['movie'])+'">'+html.escape(f['tab'])+'</a>' for f in raw)
 t=t.replace('__NOSCRIPT__',alt)
 page=t.replace('__GUIDE__',json.dumps(data,ensure_ascii=True,separators=(',',':'))).replace('__POSTERS__',''.join(mk(f['img']) for f in raw))
 assert page.isascii()
 return page,dict(files={f:sha(P/f) for f in sorted(files)},guide=sha256(page.encode()).hexdigest())
if __name__=='__main__':
 tag=sys.argv[1]
 assert tag.isdigit() and int(tag)>=4
 content,manifest=build(tag)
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

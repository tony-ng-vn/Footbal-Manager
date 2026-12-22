# G. What would a manager notice?

I would fund a credible way to switch play under pressure before a more detailed body model.
Keep contact, a free ball and real crossings as constraints.
The test is whether a spectator can explain the surprise and recognize a change of plan (source/docs/ROADMAP.md:3-5,56-62).

## The strongest case against physics first

A manager can already see a coaching decision in the geometry.
Across each of four seeds, shirts 7 and 11 were farther apart laterally than 2 and 3 in 82.5-86.1% of home samples and only 3.0-3.3% of away samples.
That fits wingers versus overlapping backs (source/src/eleven/coaching.ts:29-66, source/src/eleven/decisions.ts:427-438,463-469).
These are descriptive samples with fixed teams, so swapping plans still matters.

What can players do with that width?
Of 4,359 pass strikes with a next contact or exit, zero displaced the ball laterally by half the 68 m pitch before that event.
In 1,345 of 4,271 with a preceding whole-second sample, a teammate was at least 40 m across from the eventual strike point.
That measures spacing only.
Sight, safety and intended target are unknown (runs/{2201,2202,2203,83167}-base-{paths,events}.json:1, source/src/eleven/formation.ts:8-11,22-38).

The three rows in paired.jpg compare full-pitch Wide with tighter, oblique footage.
Player size and angle alone change which cues are readable.
The archive already has a tracking camera (source/src/eleven-view/camera.ts:20-36,57-82).
Those stills cannot diagnose motion quality.

## Where that argument breaks

A manager cannot exploit an option the body cannot execute.
The passer estimates ground travel and discounts distance beyond 30 m (source/src/small-match/perception/reach.ts:32-44, source/src/eleven/decisions.ts:630-635).
Live boot velocity and contact normal have zero vertical component, while the lab supports elevation and offset (source/src/small-match/rules/contact.ts:157-172, source/src/physics/strike.ts:23-47).
This limits deliberate loft even if the player spots the run.
The data cannot apportion blame between choice and execution.

Contact also creates a story worth keeping.
In frames/goal/{035,046,062,070,079}.jpg, red 4 contests the cutback with blue 9.
Red registered control at 350.575 s, yet the very next event was blue 9 shooting at 352.205 s, then the crossing at 353.068 s (runs/83167-base-events.json:1, zero-based 641-645).
Control records proximity and relative speed without granting ownership (source/src/small-match/engine.ts:258-275).
That supports an independent ball without proving a need for more joints.

## The experiment that would change my vote

Keep stock as a baseline.
Give two equal-budget prototypes the same perceived options, effort limits, ground and loft choices, free flight, receiving rules and renderer.
Compare a calibrated contact approximation against contact derived from planted stance and boot trajectory.
Both require actual contact.
Cross each with an instruction to hold width or come inside, using identical starts, then swap lineups and vary defensive cover on unseen seeds.

Blind management players to implementation and team identity.
Randomize 1x clips from ordinary possessions and duels, including failures, at the same camera and scale.
Ask which passage feels more like football, which instruction changed and who won the next touch.
Check answers against logs and repeat on full matches.
Pre-register a physical-model win only if its paired preference exceeds 60%, the 95% interval clustered by viewer and fixture clears 50%, tactical identification holds within five percentage points and replay and runtime budgets pass.
If both beat stock equally, fund the simpler option.
An imprecise result stays open.
This is a proposed test, not a viewer result.

<details>
<summary>Complete review commands and image reads</summary>

The requested archive was labeled review/physical-player fa0d8af.
I used no Git or external sources and generated no matches.
The first shell block ran in $REPO.
Each subsequent block ran separately in /private/tmp/fm-independent.4WaIcvkI.

```sh
pwd
ls -la /private/tmp/fm-independent.4WaIcvkI
ls -la /private/tmp/fm-independent.4WaIcvkI/source
ps -axo pid,etime,comm | grep -Ei 'agent-process|football|node|bun|ffmpeg|python' | head -50
```

```sh
du -ah runs | sort -h | tail -80
ls -R frames | head -100
wc -l source/docs/{ROADMAP,HANDOFF}.md
nl -ba source/docs/ROADMAP.md | head -90
nl -ba source/docs/HANDOFF.md | head -90
```

```sh
wc -l runs/*
for f in runs/2201*; do echo "$f"; head -c 1700 "$f"; echo; done
for d in frames/*; do ls "$d" | tail -1; file "$d/000.jpg"; done
ls source/src
rg -n 'physical|11v11|match|watch' source/README.md
```

```sh
rg --files source/src/eleven source/src/small-match source/src/eleven-view | sort
python3 -B - <<'PY'
import glob,json,collections
for f in sorted(glob.glob('runs/*summary*')):
 d=json.load(open(f))
 print(f,{k:(str(v)[:170] if len(str(v))>170 else v) for k,v in d.items()})
 e=json.load(open(f.replace("summary","events")))
 print(len(e),e[-1],collections.Counter((i["kind"],i.get("action",i.get("restart"))) for i in e))
PY
```

```sh
for f in source/src/eleven/{decisions,offers,formation}.ts; do echo "$f"; nl -ba "$f"; done
```

```sh
python3 -B - <<'PY'
import json
for i,e in enumerate(json.load(open("runs/83167-base-events.json"))):
 if any(a <= e["time"] < b for a,b in [(0,16),(345,356),(547,553),(735,745),(2625,2630)]):print(i, round(e["time"],3),e["kind"], e.get("action",""), e.get("player",""),*(round(x,2) for x in e["position"].values()),round(e.get("speed",0),2))
PY
nl -ba source/src/eleven-view/camera.ts | head -170
rg -n 'swing|loft|ball.z|vertical|strike|impulse|body' source/src/small-match/rules/contact.ts
rg -n 'swing|shoot|pass|metres' source/src/small-match/player.ts
```

```sh
nl -ba source/src/eleven/coaching.ts | head -200
nl -ba source/src/small-match/player.ts | sed -n '181,282p'
nl -ba source/src/small-match/rules/contact.ts | sed -n '111,179p'
rg -n 'direction|Direction|presets|plan|squad|coach|start' source/src/eleven/match.ts
rg -n 'control|strike|action|speed' source/src/small-match/engine.ts
```

```sh
nl -ba source/src/eleven/match.ts | sed -n '24,42p;95,132p'
nl -ba source/src/eleven/decisions.ts | sed -n '399,477p'
nl -ba source/src/small-match/engine.ts | sed -n '156,171p;256,282p'
python3 -B - <<'PY'
import json
p=json.load(open("runs/83167-base-paths.json"))
for r in p[:3]+[r for r in p if r[0] in [348,349,350,351,352,353,2627,2628]]:
 print([round(x,2) for x in r])
PY
```

```sh
python3 -B - <<'PY'
import json,statistics as st,math
for seed in (2201,2202,2203,83167):
 def read(k):return json.load(open(f'runs/{seed}-base-{k}.json'))
 rows=read('paths')
 print(seed,len(rows))
 assert all(len(r)==47 for r in rows)
 for t in (0,1):
  def span(r,a,b):return abs(r[2+22*t+2*a]-r[2+22*t+2*b])
  dif=[span(r,7,11)-span(r,2,3) for r in rows]
  print('7/11,2/3,diff,positive fraction',*[round(st.mean(v),3) for v in ([span(r,7,11) for r in rows],[span(r,2,3) for r in rows],dif,[x>0 for x in dif])])
 ev=read('events')
 counts=[]
 for i,e in enumerate(ev):
  if e['kind']=='strike' and e['action']=='pass':
   f=next((a for a in ev[i+1:i+10] if a['kind']!='control'),None)
   if f and f['kind']!='restart':
    x,y=e['position'].values()
    u,v=f['position'].values()
    counts.append((math.hypot(x-u,y-v),abs(y-v),f['team']!=e['team'] and f['kind'] in ('touch','strike') and f['time']-e['time']<.25))
 print('passes,measured,max d,max lateral,immediate opponent',sum(e['kind']=='strike' and e['action']=='pass' for e in ev),len(counts),max(c[0] for c in counts),max(c[1] for c in counts),sum(c[2] for c in counts))
PY
nl -ba source/src/small-match/player.ts | sed -n '243,258p'
nl -ba source/src/small-match/perception/reach.ts | grep -C 5 'function passSwing'
```

```sh
python3 -B - <<'PY'
import json,math
total=unresolved=wide=half=near=filled=0
for seed in (2201,2202,2203,83167):
 ev=json.load(open(f'runs/{seed}-base-events.json'))
 rows={r[0]:r for r in json.load(open(f'runs/{seed}-base-paths.json'))}
 for i,e in enumerate(ev):
  if e['kind']!='strike' or e['action']!='pass':continue
  total+=1
  f=next((a for a in ev[i+1:] if a['kind']!='control'),None)
  if not f or f['kind']=='restart':
   unresolved+=1
   print('missing',seed,i,e['time'])
   continue
  dy=abs(f['position']['y']-e['position']['y'])
  half+=dy>=34
  near+=f['team']!=e['team'] and f['kind'] in ('touch','strike') and f['time']-e['time']<.25
  r=rows.get(round(e['time']))
  if r:
   filled+=1
   ys=r[4+e['team']*22:26+e['team']*22:2]
   wide+=any(abs(y-e['position']['y'])>=34 for y in ys)
 print(seed,total,unresolved,wide,filled,half,near)
PY
nl -ba source/src/small-match/rules/boundary.ts | head -70
rg -n 'default|Wide|Broadcast' source/src/watch.ts source/watch.html source/src/eleven-view/view.ts
```

```sh
nl -ba source/src/small-match/perception/reach.ts | sed -n '31,139p'
rg -n 'Broadcast|Wide' source/src/eleven* source/src/main.ts source/src/watch.ts source/eleven.html | head -35
nl -ba source/src/small-match/rules/boundary.ts | sed -n '69,111p'
nl -ba source/src/small-match/rules/contact.ts | sed -n '217,242p'
```

```sh
nl -ba source/src/physics/strike.ts | head -125
rg -n 'loft|chip|launch|elevation|ground' source/src/{ball.ts,contact-map.ts,physics,small-match/model.ts} | head -60
nl -ba source/src/eleven-view/view.ts | head -85
rg -n 'direction|pass|ball|keeper' source/docs/observer.md | head -40
```

```sh
python3 -B - <<'PY'
import json,math,collections
n=collections.Counter()
for seed in (2201,2202,2203,83167):
 def read(k):return json.load(open(f'runs/{seed}-base-{k}.json'))
 ev=read('events')
 rows={r[0]:r for r in read('paths')}
 for i,e in enumerate(ev):
  if e['kind']!='strike' or e['action']!='pass':continue
  f=next((a for a in ev[i+1:] if a['kind']!='control'),None)
  if not f or f['kind']=='restart':continue
  n['measured']+=1
  n[f['kind']]+=1
  n['half']+=abs(f['position']['y']-e['position']['y'])>=34
  n['opponent250']+=f['team']!=e['team'] and f['kind'] in ('touch','strike') and f['time']-e['time']<.25
  r=rows.get(math.floor(e['time']))
  if not r:continue
  n['sampled']+=1
  ys=r[4+22*e['team']:26+22*e['team']:2]
  assert len(ys)==11
  n['far']+=any(j!=int(e['player'].split('-')[1]) and abs(y-e['position']['y'])>=34 for j,y in enumerate(ys,1))
  n['far40']+=any(j!=int(e['player'].split('-')[1]) and abs(y-e['position']['y'])>=40 for j,y in enumerate(ys,1))
 print(seed,n)
print(ev[11:13],ev[641:646])
PY
nl -ba source/src/physics/shot.ts | head -25
nl -ba source/docs/observer.md | head -25
```

I checked the report with the following commands.

```sh
wc -lc G.md
head -5 G.md
tail -5 G.md
LC_ALL=C grep -n '[^ -~]' G.md || true
```

I also used the image viewer directly.

```js
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/paired.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/pass/000.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/duel/000.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/000.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/stall/000.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/open/000.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/035.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/046.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/056.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/062.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/070.jpg"}))
image(await tools.view_image({path:"/private/tmp/fm-independent.4WaIcvkI/frames/goal/079.jpg"}))
```

</details>

# D. Coach review of fa0d8af

**I would recognize the two attacking shapes with the labels hidden.**
I see credible pressing sequences and one side recycling more patiently.
I would hesitate to name the teams from their pressing or their chance creation.
The fixture claims inspiration, and the launch seed was selected for chances on both sides ([source/docs/match-lab.md]($AUDIT/source/docs/match-lab.md):9-12, [source/src/eleven/match.ts]($AUDIT/source/src/eleven/match.ts):25-44).
I inspected selected frames and recorded movement, without a blind panel, continuous video or private decision traces.

## What survives the swap

In settled midfield play, home 7 and 11 were outside 2 and 3 on both flanks in 2,055/2,124 samples.
Away 2 and 3 supplied that width in 1,428/1,434.
The contrast survived longer possessions, level scores, both halves, two additional seeds and all four swaps with sides reversed ([D-results.txt]($AUDIT/D-results.txt):2-11,24-33, [D-check.txt]($AUDIT/D-check.txt):8-13, [D-four.txt]($AUDIT/D-four.txt):1-24).
At 455 s in 2201, home 4 is alongside 6 ahead of three defenders, with five further forward.
That strict 3-2-5 occurred in 538/2,124 samples.
At 84 s away 2 has the ball wide, 3 stretches the far side and 9 sits behind both inside forwards, a relationship present in 45% of away samples ([D-check.txt]($AUDIT/D-check.txt):1-4,15,23).
These are recurring options.
The extra midfielder depends on perceived cover ([source/src/eleven/decisions.ts]($AUDIT/source/src/eleven/decisions.ts):326-340,444-457).

[UEFA on City against Madrid in 2023](https://www.uefa.com/uefachampionsleague/news/0281-180d619da997-c0a9d363f3eb-1000--analysis-city-overwhelm-madrid/) describes the extra pivot, switches to wide wingers and collective pressure.
[Coaches' Voice on Liverpool in 2019/20](https://learning.coachesvoice.com/liverpool-manchester-city-premier-league-2019-20-title-race-jurgen-klopp-pep-guardiola/) describes a dropping nine, asymmetric full-backs, counterpress and recovery.
The game's two overlapping backs have mirrored anchors ([source/src/eleven/coaching.ts]($AUDIT/source/src/eleven/coaching.ts):29-65).
Neither reference sets a numerical target.

## Pressure with two possible endings

In 2201 at 1549.87 s, home 6 controls away 2's misplaced pass.
Away 7 is closest first, 2 follows the attempted exit to home 3, recovers at 1552.89 and finds 7 ([D-swap.txt]($AUDIT/D-swap.txt):69-85).
At 354-363 s away 9 and 11 converge and 7 touches the ball, yet home 5 escapes via 3 to 10 ([D-check.txt]($AUDIT/D-check.txt):16-22, [D-swap.txt]($AUDIT/D-swap.txt):19-34).
This looks like successive pressure.
Positions alone cannot establish an intended screen ([source/src/eleven/decisions.ts]($AUDIT/source/src/eleven/decisions.ts):379-399,515-521).

At level scores after final-third losses, two defenders came within 5 m in three seconds more often for away (64/148 vs 20/58).
Five-second recoveries went the other way (69/157 vs 43/65).
That recovery ordering reversed in midfield and in two additional matches with only 11 qualifying home final-third losses ([D-results.txt]($AUDIT/D-results.txt):13-14,35-36, [D-check.txt]($AUDIT/D-check.txt):9-13).
Pressure and winning the ball are different observations.

## Where buildup falls short

In 12 previous matches, home played 6,863 pass strikes to away's 5,900 but took 12 shots to 90, with no home shot in seven games ([D-results.txt]($AUDIT/D-results.txt):46-59).
From midfield, 1,093/2,900 home passes reaching a teammate went backward against 526/2,608 away.
Neither side found a teammate 34 m across in one open pass ([D-check.txt]($AUDIT/D-check.txt):31-36).
Multi-pass switches remain possible.
Among final-third passes reaching a teammate, only 8/251 and 37/1,206 gained 5 m upfield.
The pattern repeats on fresh seeds and after swaps ([D-four.txt]($AUDIT/D-four.txt):25-30).
A counterexample matters.
In 83167, 7 cuts back to 8 at 342.93 s, 8's next pass reaches opposing 4, then 9 scores after 4 controls ([runs/83167-base-events.json]($AUDIT/runs/83167-base-events.json):1 [634-645], [frames/goal/025.jpg]($AUDIT/frames/goal/025.jpg)).
A useful cutback loses ground, and this goal came after a turnover.

## Limits and next check

The swaps reversed shot advantage in all four pairs, but changed the first receiver in three ([D-four.txt]($AUDIT/D-four.txt):1-24).
Role changes alter starting positions, both sides differ in multiple instructions and player profiles, and coaches adapt ([source/src/eleven/formation.ts]($AUDIT/source/src/eleven/formation.ts):22-38, [source/src/eleven/coaching.ts]($AUDIT/source/src/eleven/coaching.ts):114-142).
Variant labels alone cannot verify what was fixed.
The older swap rows used different seeds, and repeated mirror rows reduce 170 rows to 144 distinct kind/seed pairs ([D-results.txt]($AUDIT/D-results.txt):60-68).
Before attributing the gap to pressing, hold both starting shapes, abilities and opponent fixed, change only one press setting, and inspect the first changed decision and the next exit.

## Audit

All archive paths are relative to /private/tmp/fm-independent.4WaIcvkI.
See [D-review.py]($AUDIT/D-review.py):4-81 for measures, [D-check.py]($AUDIT/D-check.py):4-35 for sensitivity checks and [D-swap.py]($AUDIT/D-swap.py):4-38 for swaps and the broader pass test.
I used one-second midfield samples after six seconds of uninterrupted same-side events with that side nearest within 2 m, reversing axes after halftime.
The 3-2-5 test requires 4 and 6 within 5 m of each other's depth and both over 2 m ahead of 2, 3 and 5, with 7-11 all further forward.
Samples are correlated.
Losses use control or pass, carry or shot strikes changing side after at least three seconds since the previous change.
Pressure stops at regain or stoppage and excludes losses without a tracking sample.
A control is proximity after a touch ([source/src/small-match/engine.ts]($AUDIT/source/src/small-match/engine.ts):258-275).
The midfield pass test excludes first strikes after restarts and requires the very next event to be a teammate.
The final-third test includes restarts and permits incidental same-player touches for five seconds before the next teammate, stopping at another strike, opponent or stoppage.
Neither measures intent.

Raw files have a single line with zero-based indices.
The examples use [runs/2201-base-paths.json]($AUDIT/runs/2201-base-paths.json):1 [82,451,352-358,1543-1548] and [runs/2201-base-events.json]($AUDIT/runs/2201-base-events.json):1 [167,717-741,863-889,2774-2785].
[D-four.txt]($AUDIT/D-four.txt):1-24 uses line 1 of runs/{2201,2202,2203,83167}-{base,swap}-{events,paths}.json.
The additional base seeds are 2204 and 2205.
[D-results.txt]($AUDIT/D-results.txt):46-59 names each /tmp/fm-review/raw/events-*.json:1.
Seed 83167 matched the new events after removing the period field and was counted once in that set ([D-results.txt]($AUDIT/D-results.txt):1).
[D-results.txt]($AUDIT/D-results.txt):60-68 maps [/tmp/fm-review/evidence/plan-variants.jsonl](/tmp/fm-review/evidence/plan-variants.jsonl):1-170 to each variant, including duplicate lines 79 and 105.
No fresh simulations or Git operations were run.

<details>
<summary>Commands, inspected frames and source lookups</summary>

The first shell block ran in the original working directory.
The preflight registry search supplied no evidence for this review.
All later blocks ran in /private/tmp/fm-independent.4WaIcvkI.
The first web search was retried after a response-format error.
The two pages linked above were then opened for the sections on formations, features, possession, defence and full-backs.
The tool calls inspected these frames and wrote the three analysis scripts above plus this report with apply_patch.
The initial D-check.py contained an inert conditional removed by the recorded sed command.

- view_image frames/open/000.jpg
- view_image frames/open/060.jpg
- view_image frames/open/119.jpg
- view_image frames/pass/000.jpg
- view_image frames/pass/017.jpg
- view_image frames/goal/025.jpg

```text
web.run {"search_query":[{"q":"site:uefa.com 2022/23 Manchester City Stones Rodri build up three two high wide wingers UEFA analysis Real Madrid"},{"q":"site:coachesvoice.com Liverpool 2019/20 tactical analysis Klopp pressing Firmino front three full backs Liverpool 2019/20 pressing triggers"}],"response_length":"medium"}
web.run {"search_query":[{"q":"site:uefa.com 2022/23 Manchester City Stones Rodri build up three two high wide wingers UEFA analysis Real Madrid"},{"q":"site:coachesvoice.com Liverpool 2019/20 tactical analysis Klopp pressing Firmino front three full backs Liverpool 2019/20 pressing triggers"}],"response_length":"medium"}
web.run open the two reference URLs linked above with short response length.
```

Shell block 1

```sh
pwd
ls -la /private/tmp/fm-independent.4WaIcvkI
ls -la /tmp/fm-review/raw/events-*.json /tmp/fm-review/evidence/plan-variants.jsonl
ps -axo pid,etime,comm | grep -E 'bun|node|football|python' | head -30
```

Shell block 2

```sh
ls -lah runs frames
ls source
wc -l source/docs/{HANDOFF,ROADMAP}.md
nl -ba source/docs/ROADMAP.md | head -100
nl -ba source/docs/HANDOFF.md | head -90
head -c 1200 /tmp/fm-review/raw/events-42.json
head -c 1400 /tmp/fm-review/evidence/plan-variants.jsonl
```

Shell block 3

```sh
rg -n -i 'city|liverpool|klopp|guardiola|atletico' source/src source/docs -g '*.ts' -g '*.md' | grep -Ei 'city[ .":,)]|\bcity|liverpool|klopp|guardiola|atletico' | grep -v -i 'velocity\|capacity\|opacity\|electricity' | head -110
for f in runs/2201*; do echo "$f"; head -c 1200 "$f"; echo; done
ls frames/open | head
wc -l /tmp/fm-review/evidence/plan-variants.jsonl
awk -F'"' '{print $4}' /tmp/fm-review/evidence/plan-variants.jsonl | sort | uniq -c
```

Shell block 4

```sh
nl -ba source/src/eleven/match.ts | head -180
nl -ba source/docs/match-lab.md | head -56
nl -ba source/docs/research/pressing.md | head -60
ls source/src/eleven
rg -n 'press|width|direct|compact|support' source/src/eleven -g '*.ts' | head -100
ls source/docs/research
```

Shell block 5

```sh
nl -ba source/src/eleven/coaching.ts | head -145
nl -ba source/src/eleven/formation.ts | head -95
nl -ba source/src/eleven/decisions.ts | sed -n '192,231p;379,540p;619,641p'
nl -ba source/docs/observer.md | head -70
nl -ba source/docs/HANDOFF.md | tail -55
```

Shell block 6

```sh
python3 - <<'PY'
import json,glob,collections
load=lambda path: json.load(open(path))
for f in sorted(glob.glob('runs/*paths.json')):
 p=load(f)
 e=load(f.replace('paths','events'))
 print(f,len(p),p[0][0],p[-1][0],collections.Counter(len(i) for i in p),collections.Counter((i['kind'],i.get('action')) for i in e))
print(list(load("runs/83167-base-summary.json").keys()))
for i,e in enumerate(load("runs/83167-base-events.json")[:65]):print(i,round(e['time'],2),e.get('player'),e['kind'],e.get('action'),*[round(x,1) for x in e.get("position",{}).values()])
print('Old vs new: 83167', [{k:v for k,v in e.items() if k!="period"} for e in load("/tmp/fm-review/raw/events-83167.json")]==load("runs/83167-base-events.json"))
PY
nl -ba source/src/eleven/decisions.ts | sed -n '379,471p'
nl -ba /tmp/fm-review/evidence/plan-variants.jsonl | sed -n '1~12p'
```

Shell block 7

```sh
nl -ba /tmp/fm-review/evidence/plan-variants.jsonl | awk 'NR%12==1 || /"seed":1000,/'
ls runs | grep paths
python3 - <<'PY'
import json,collections
e=json.load(open("runs/83167-base-events.json"))
print([i for i in e if i["kind"] in ["restart","goal"]][:5])
print([(i["time"],i.get("team"),i.get("action"),i.get("player")) for i in e if i.get("action")=="shoot" and i["kind"]=="strike"])
for t in (8,10,13,16,18,19,20,22):
 s=next(p for p in json.load(open("runs/83167-base-paths.json")) if p[0]==t)
 import math
 print(t,[round(i,1) for i in s[1:3]],sorted([(round(math.dist(s[1:3],s[i:i+2]),2),('home' if i<25 else 'away')+str(((i-3)//2)%11+1)) for i in range(3,47,2)])[:6])
PY
rg -n -i 'pass|press|inver|support|swap|coach' source/tests/*eleven* | head -55
```

Shell block 8

```sh
ls runs
nl -ba source/src/eleven/decisions.ts | sed -n '1,115p'
nl -ba source/docs/HANDOFF.md | sed -n '120,148p'
rg -n 'kind: .control.|control.*event' source/src/small-match | head -20
```

Shell block 9

```sh
python3 D-review.py > D-results.txt && nl -ba D-results.txt
```

Shell block 10

```sh
nl -ba source/src/small-match/engine.ts | sed -n '254,285p'
nl -ba source/src/eleven/decisions.ts | sed -n '323,378p'
nl -ba D-review.py | sed -n '1,140p'
ls runs | grep paths
```

Shell block 11

```sh
python3 - <<'PY'
import json
E=json.load(open('runs/2201-base-events.json'))
for i,e in enumerate(E):
 if any(a<e['time']<b for a,b in [(349,364),(1395,1410),(438,464),(75,90)]):
  print(i,round(e['time'],2),e.get('player'),e['kind'],e.get('action'),*[round(x,1) for x in e.get("position",{}).values()])
PY
ls runs | grep paths
```

Shell block 12

```sh
sed -i '' '/if False else None/d' D-check.py
python3 D-check.py > D-check.txt && nl -ba D-check.txt
```

Shell block 13

```sh
python3 - <<'PY'
import json,math
es=json.load(open('runs/2201-base-events.json'))
for i in range(2770,2791):
 e=es[i]
 print(i,round(e['time'],2),e.get('player'),e['kind'],e.get('action'),*[round(x,1) for x in e.get("position",{}).values()])
for i,p in enumerate(json.load(open('runs/2201-base-paths.json'))):
 if 1548<=p[0]<=1556: print(i,p[0],*(round(v,1) for v in p[1:3]),sorted((round(math.dist(p[1:3],p[j:j+2]),1),(j-25)//2+1) for j in range(25,47,2))[:4])
PY
rg -n 'distance|metres|pass|swing|speed' source/src/small-match/player.ts | head -70
ls runs | grep paths
```

Shell block 14

```sh
ls runs | grep -v base
python3 - <<'PY'
import json,glob
for f in sorted(glob.glob('runs/*swap-summary.json')):
 s=json.load(open(f))
 print(f,s.keys(),s['score'],str(s.get("counts"))[:300])
 print('sample',json.load(open(f.replace('summary','events')))[:2])
 print('initial shape', [round(v,1) for v in json.load(open(f.replace('summary','paths')))[0]])
 print('adjustments',json.load(open(f.replace('summary','changes')))[:2])
PY
nl -ba source/src/small-match/player.ts | sed -n '198,211p;241,258p'
nl -ba source/docs/observer.md | sed -n '14,37p'
```

Shell block 15

```sh
python3 D-swap.py > D-swap.txt && nl -ba D-swap.txt
```

Shell block 16

```sh
python3 - <<'PY'
import json
for i,e in enumerate(json.load(open("runs/83167-base-events.json"))):
 if 337<e['time']<354 and (e['kind']!='touch' or e['action']=='receive'):
  print(i,round(e['time'],2),e.get('player'),e['kind'],e.get('action'),*[round(x,1) for x in e.get("position",{}).values()])
PY
ls runs | grep paths
nl -ba D-swap.py | tail -38
nl -ba D-check.py | head -41
```

Shell block 17

```sh
sed 's/2201,83167/2201,83167,2202,2203/g' D-swap.py | python3 - | head -30 > D-four.txt
nl -ba D-four.txt
ls -l D-*
```

Shell block 18

```sh
python3 - <<'PY'
from pathlib import Path
import re
s=Path("D.md").read_text(encoding="ascii")
for path in re.findall(r'\]\((/[^)]+)\)',s):
 assert Path(path).is_file(),path
print('Report checked.', len(s.split('## Audit')[0].split()), 'words before audit.')
PY
```

</details>

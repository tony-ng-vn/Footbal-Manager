# Does waiting lose a rolling strike under pressure?

**One validation example, none on fresh starts.**
The defender beat a delayed plan that would have succeeded alone after the immediate kick had already made clean contact in its matched race.
Three similar fresh examples failed the overlap screen.
The [original no-delay verdict](../earliest/README.md) stands.
This experiment measures who touches first, without awarding possession or predicting what happens next.

## Frozen comparison

The first 57 lines of [pressure.ts](pressure.ts) are byte-identical to [earliest.ts](../earliest/earliest.ts).
The arms request an immediate kick, choose the earliest predicted kick from rest, or allow the same predictor to reposition.
The third arm selected no sidestep on these openings, so the two plans coincided.
The earlier 37 ms example was development evidence only.

A clean strike requires first contact by the right boot within eight ticks of nominal kick tick 65.782, incoming speed at least 0.5 m/s, at least 3 m/s added forward versus free motion and forward speed at least as large as absolute lateral speed.
A delay costs a strike only if immediate wins cleanly under pressure, the plan strikes cleanly later when alone and the defender reaches the ball first against that plan.
One eligible fresh case would establish an example in this model.
The rule, starting groups, overlap checks and budget were declared before scoring.
The source was frozen before fresh evaluation.

| Group | Immediate clean | Each plan clean | Paired gains / losses |
| --- | ---: | ---: | ---: |
| Validation alone | 6/8 | 7/8 | 1 / 0 |
| Fresh alone | 8/12 | 10/12 | 2 / 0 |
| Validation under pressure | 19/20 | 18/20 | 0 / 1 |
| Fresh under pressure | 26/30 | 26/30 | 0 / 0 |

Each opening has four defender starts, so these are repeated comparisons.
Excluding an entire triplet when any arm risks overlap removed 12/32 validation and 18/48 fresh races.
Seven validation and eleven fresh openings retained at least one defender start.
On the exact 30 eligible fresh starts, repeating the matched solo results gives 26 immediate successes and 28 planned successes.
Pressure removed both planned rescues.
All nine eligible fresh comparisons with a delayed viable solo strike retained the clean strike.

## What happened

The validation example crossed at tick 83 with initial velocity (+1.8, -0.3) m/s and defender starting Y of 1.75 m.
From the common start at 120 Hz, the immediate strike came at tick 67.75, the defender touched against the plan at 72.56, and the planned strike alone came at 74.33.
Waiting added about 55 ms and the defender arrived about 15 ms before the later strike.
Cloud reported minimum horizontal clearances of 8.6 mm immediate and 121.8 mm planned.
The small immediate margin makes this example sensitive to the body model.

At fresh positive-X crossings 77, 80 and 82 with defender Y of 1.55 m, the apparent denials failed the screen by 63.6, 112.4 and 117.2 mm respectively.
These cannot establish a fresh loss.
At positive-X crossings 86 and 99 with the same defender Y, immediate alone made poor contact.
The defender arrived at ticks 65.38 and 66.36 before planned solo strikes at 77.48 and 91.19.
Those were lost improvements over a poor kick, not lost immediate successes.

Fresh solo immediate produced three poor contacts and one genuine miss.
Each solo plan produced two poor contacts and no misses.
Under eligible fresh pressure each arm recorded two poor contacts, two defender wins, no ties and no complete misses.
The sole fresh opening with an immediate solo miss lost all four pressured comparisons to the overlap screen.

## Physical and replay checks

The second Body Lab player starts facing the attacker at X = -0.25 m with boots and plant anchors rotated and translated with the body.
It pursues the current ball position plus 0.18 seconds of current velocity using ordinary strafe inputs at a requested 2.25 m/s.
It cannot see future samples, the attacker's chosen plan or the crossing label.

Each 120 Hz tick proposes both players' swept contacts from separate copies of one shared opening ball state.
Every proposal without a touch must equal a single free advance.
With no contact, the race commits that one free state.
Otherwise it ends at the earliest fractional contact, retaining the winning solver's ball response and explicitly identifying ties.
A 300-tick observation limit records a miss without declaring a winner.

The separation screen checks all opposing body and boot disk pairs continuously along each tick through the first touch.
It uses 30 cm body radii and boot disks enclosing toe, heel and ankle with 6 cm padding.
The screen can reject vertically separated feet and cannot establish full anatomical clearance.
There is no body collision response.
The exclusion rate and repeated starts prevent a broad estimate of how often delay costs a strike.

## Evidence and replay

In [metrics.json](metrics.json), each row uses the source fixture order, positive then negative X velocity.
The first three fields give solo immediate, timing and movement results.
C means clean, P means poor and a dash means no touch.
Divide the two numbers by 100 for contact tick and incoming m/s.
The next four fields cover defender Y of 1.55, 1.75, 1.95 and 2.15 m.
A dot retains all solo results.
An integer mask before the colon marks defender-first arms with bits 1, 2 and 4 respectively.
The number following the colon is the defender tick multiplied by 100.
X excludes the entire triplet.
Use the rows flag for unrounded times, plans, clearances and ball states.

Cloud used one CPU, up to eight 20-second commands, Node v24.22.3 and TypeScript 5.9.3 at f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989.
Run from the repository root in Bash.

```bash
source cloud/env.sh
lab=research/human-motion/boot-window/pressure
timeout 20 taskset -c 0 node "$lab/pressure.ts" --validation
timeout 20 taskset -c 0 node "$lab/pressure.ts" | cmp - "$lab/metrics.json"
timeout 20 taskset -c 0 node "$lab/pressure.ts" --rows
timeout 20 taskset -c 0 node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target es2022 --module nodenext --allowImportingTsExtensions "$lab/pressure.ts"
```

Cloud reported passing strict type checks, all 300 arm repeats and all 240 reversed-order pressure checks.
Local review verified the frozen prefix and both file hashes, then decoded the compact results to recount exclusions, clean strikes, poor contacts, misses, losses and erased rescues.
Clearance measurements came from Cloud.
No local simulation was run.

```text
61874e14fcdc10155aa5d8b331df67906574cb52277ef34c4f7bf36531815f5b  pressure.ts
5895e9af6f9382656d07d1935444bcd25dfad0fe382180b0447656aae4563a93  metrics.json
```

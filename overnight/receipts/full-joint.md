# What happened when we played the whole game again

Keep [Joint](../Joint.patch) as an experimental replay version.
It fixes three reproducible inconsistencies in the current match engine.
It did not solve the lack of physical contact between the rendered boot and the ball.
We used the [same frozen screen](full-check.md) on the [six original matches](full/reference/screen.json), the [forecast correction alone](full/endpoint/screen.json) and [all three corrections](full/joint/screen.json).
The six matches were historical tests, so this is a regression screen.

| Observation | Original | Forecast alone | Joint |
| --- | ---: | ---: | ---: |
| Goals | 13 | 11 | 17 |
| Shots | 62 | 64 | 84 |
| Pass attempts from the strike record | 6466 | 6470 | 6556 |
| First physical touch by the other team | 1483 | 1517 | 1513 |
| Opponent first to control or strike inside four seconds | 1399 | 1469 | 1445 |
| First opponent touch followed by our team's action | 259 | 231 | 236 |
| All ball contacts | 40693 | 41851 | 41277 |
| Merged runs of five or more contacts within 100 ms | 746 | 781 | 802 |
| Largest number of contacts inside 100 ms | 29 | 28 | 28 |
| Restarts | 127 | 134 | 141 |
| Mean live minutes per game | 88.80 | 88.81 | 88.57 |
| Seconds tagged with control in the full sample | 6513.05 | 6600.90 | 6423.30 |
| Mean distance per outfield player in km | 14.27 | 14.22 | 14.13 |
| Returns after one second in isolated movement | 5809 / 39167 | 5598 / 38070 | 5865 / 38339 |
| Returns after two seconds | 3917 / 15160 | 3833 / 14845 | 4007 / 14862 |
| Maximum sample height in m | 0.272 | 0.224 | 0.255 |
| Maximum sampled horizontal speed in m/s | 16.84 | 16.90 | 18.57 |
| Longest stoppage in seconds | 12.45 | 12.45 | 12.55 |
| Longest still interval in play in seconds | 2.75 | 2.95 | 3.65 |

Control flags omit much of the time the ball spends in flight or between touches.
The first-contact and first-action rules answer different questions.
An overlap of five-contact windows counts as a single run under [the scorer](full-score.py).
More such runs raise a contact stability concern even when the single largest count is smaller.
Full-game changes include the consequences of new decisions, incidents and restarts.

| Seed | Original score | Joint score | Original shots by side | Joint shots by side |
| --- | ---: | ---: | ---: | ---: |
| 83167 | 2-1 | 0-3 | 3-5 | 0-20 |
| 2201 | 0-0 | 1-4 | 0-10 | 3-9 |
| 2202 | 1-0 | 0-1 | 2-6 | 0-15 |
| 2203 | 0-5 | 0-3 | 0-15 | 0-16 |
| 2204 | 0-2 | 0-2 | 1-8 | 2-9 |
| 2205 | 0-2 | 1-2 | 0-12 | 2-8 |

## What changed first

In 83167 the first changed event identity was at zero-based position 31.
The original record gives Away 8 control at 11.03333 s.
Joint records a pass by Home 10 at 10.90385 s.
A recorded event can already have a different position before its identity changes.
Do not read the different final score as evidence of a better pass.
The [manager test](crossover-plan.md) deliberately changes the inputs to test the asymmetry.

The 2201 and 2203 samples exceeded the original speed maximum.
With the forecast change alone, 2203 and 2204 exceeded it.
These were the only alerts under the declared maximum and duration rules.
See the [four actual impact calculations](speed-notes.md).
In 2203 the virtual foot used by Joint to compute its impulse moved at 10.22 m/s while the contact marker moved at only 0.56 m/s.
The contact calculation can lose energy and still begin with an implausible input.
The [actual player demonstration](../candidate/HANDOFF.md) preserves the visible failures.

## Reproduction

Each test uses the reviewed fa0d8af952a83b95c6d4e3617247448be6d6aa90 tree.
Use [this exact combined patch](../Joint.patch) alone.
Its SHA-256 is 9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7.
[Before](joint-baseline.json) the added checks found four failures in 34 tests.
[After](joint-source.json) all 34 passed.
The clean [224 tests](package-joint-test01/proof.json) and [build](package-joint-build01/proof.json) passed.
The bundler flagged large output chunks.
The [repeated 83167 run](full/joint/83167-repeat/passed.json) matched its own first run including event, frame, coach and final state hashes.
The historical comparison inside that receipt is expected to differ.
The separate [official match tool](joint-official.json) agreed after accounting for the CLI summing both teams and labelling restarts differently.
The initial comparison failed because it compared the shapes directly.
Keep the original and revised versions distinct when replaying old saves.

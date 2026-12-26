# Does looking inside help the next pass?

**The glance exposed more passing options, but the same one pass reached a teammate directly in both replays.**
The timing comparison fell short of its coverage rule.
Keep the current controller and treat these as development observations.

## What did the receiver see?

Both controllers watched the same approach on the original path.
At 250 ms the glance added 74 eligible outlets and removed seven across 90 incoming situations.
A receiver could gain and lose options at once.
Each cell below counts players gained / lost across those situations.

| Opponent press | Time | Cases | Fresh rivals | Fresh teammates | Eligible outlets |
|---|---|---:|---:|---:|---:|
| 0.64 | 50 ms | 52 | 31 / 11 | 12 / 22 | 8 / 1 |
| 0.64 | 250 ms | 52 | 113 / 31 | 37 / 65 | 52 / 2 |
| 0.86 | 50 ms | 38 | 24 / 14 | 15 / 13 | 3 / 0 |
| 0.86 | 250 ms | 38 | 52 / 33 | 23 / 56 | 22 / 5 |

Both views had a fresh ball in every snapshot.
At 250 ms, 117 of the 121 teammates lost from immediate sight still had a remembered position.
The [ordinary chooser](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/player.ts#L179-L193) considers teammates last seen within 0.6 s, at least two metres from the ball and onside by the receiver's own estimate.
It can consider a remembered runner, or reject a visible one.
An eligible outlet does not guarantee that the player would attempt a pass or get one away.

## What happened when the receiver acted?

Replay each approach from kickoff with only that receiver using the newer policy.
Count their first uncontested pass strike within three seconds, before another player's intervention, a different powered action or a whistle.
A direct reception requires an uninterrupted teammate touch at least two metres away and control within two seconds of the strike.
The first three rows below give the usual gaze / inside glance totals.

| Outcome | Press 0.64 | Press 0.86 |
|---|---:|---:|
| First contact | 30 / 30 | 23 / 23 |
| Pass request | 13 / 14 | 10 / 8 |
| Pass strike | 11 / 12 | 7 / 7 |
| Strikes gained / lost | 1 / 0 | 1 / 1 |
| Direct receptions gained / lost | 0 / 0 | 0 / 0 |
| Time change with a three-second cap | -35.98 ms | -13.45 ms |
| Strikes in both arms | 11 | 6 |
| Openings with a strike in both arms | 8 / 8 | 4 / 8 |

Time change averages the difference across all opportunities at each press.
A missing strike contributes three seconds only to this measure.
An extra strike can reduce the mean without speeding up an existing pass.
All eight openings under each instruction had a visibility or option change.
Only four openings at 0.86 had paired strikes, below the [registered minimum](protocol.md#feasibility-decision) of six per press.
We cannot conclude that the glance improves timing.

### Plays worth inspecting

The [viewer](explorer.py) opens on the largest time difference among the 17 paired strikes.
Three other strikes moved earlier by less than 0.05 ms each.
The other 13 had identical times.

* In the **earlier pass** example, 78700005 at 0.64, away 6 decided to receive at 17.85 s.
  With the glance, the pass left 669.764 ms earlier.
  Away 10 gained control 2.730 s after that strike, outside the direct reception window.
  The same opening also supplied the extra strike at this press.
* In the **lost pass** example, 78700003 at 0.86, home 4 had two more options after 250 ms.
  The usual controller passed.
  With a glance the player carried instead.
* In the **direct reception** example, 78700001 at 0.64, away 6 passed to away 8 with both controllers.
  The glance added two other options.

These examples illustrate the observed outcomes.
The policy can change several sightings, subsequent choices and repeat glances together.
We cannot attribute a strike to one newly seen defender.

## Scope and replay

The [protocol](protocol.md) and [pilot record](results/pilot.json) cover seeds 78700000 through 78700007, both sides and two fixed pressing instructions against one unfamiliar squad.
The first eligible receive per focal player through second 54 counted even if the player never touched the ball.
Four of 32 fixtures had no eligible receive.
A teammate's pass was the last impulse in 68 cases, an opponent's touch or strike in 19 and another teammate action in three.
Keep all four fixtures from the same opening together.

The engine is 356cf8e and the alternate controller is its direct child 4d02730.
Later changes to defending, dribbler attention, approach and shot-angle valuation are outside this test.
Tactical plans stay fixed, unlike the adaptive sidelines in the [release pilot](../release-time/README.md).
The two studies have different samples and clocks.

The replay script extracts the original probes and tests from the Git revisions for each stage.
Run `bash research/intelligence/stopping/receiving-glance/reproduce.sh --test` to check all stages without running the matches.
To inspect the last checkout copies separately, run this from the root of a full clone.

```sh
snapshot=$(mktemp -d)
git archive bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb -- research/intelligence/stopping/receiving-glance | tar -xf - -C "$snapshot"
echo "$snapshot/research/intelligence/stopping/receiving-glance"
```

Use Bash, Git, Node 24.13.0 and Python 3.12 from the repository root.
Fetch any missing study commits without switching branches.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 356cf8e22269e303346fb2deef01e34242e87a97
git fetch --no-tags --no-write-fetch-head --refmap= origin 4d0273017e74dd2d06c6bae9e62080e8775479d8
git fetch --no-tags --no-write-fetch-head --refmap= origin 4eeb573832402a9cfa46106d6fe82f7f53062977
git fetch --no-tags --no-write-fetch-head --refmap= origin 70f3876d6cf20002060c072a222454b85be76731
bash research/intelligence/stopping/receiving-glance/reproduce.sh
```

Open `report.html` in the printed folder.
The script checks the archived probes, replay invariants and saved scores before building the offline report.
It uses disposable source copies and leaves gameplay untouched.
The [unchanged control](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/replay.ts) matched all 38,432 reference frames, including private views, decisions and events.
Every physical comparison matched through the original decision and the next incoming state.
The trace SHA-256 is `670142f91ec33ceb649c97caea6b7ef3d39ac8f2153b2c63ae9235b1eb0ce051`.

One low-priority worker on macOS arm64 took 155.42 s including tests, using 151.10 CPU seconds.
A clean run including the report took 198.83 s (178.11 CPU seconds).
The raw trace, summary and HTML matched byte for byte.
No training or validation and no reserved matches were used.

## Which observations change a passing option?

Use the same pilot trace to distinguish a changed teammate record from a change to the estimated offside line.
The [follow-up](options/README.md) reuses the same trajectories.
It does not run any new receiving policy.
Fetch the comparison code if missing.
Replace PATH/TO with the folder printed by the pilot.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 87b95e0dd84beaa79ef53ba926f3184ca113627f
bash research/intelligence/stopping/receiving-glance/reproduce.sh --options PATH/TO/openings.jsonl
```

## Did those options win the next decision?

The [first kick comparison](choice/README.md) reuses the same trace with `--choices`.
It changes only the opponent observations when replaying the original player's choice.
Five carries became passes and one pass became a carry.
Every new pass targeted a teammate who was already eligible.
The case viewer keeps this private comparison separate from the two live outcomes.

## Why did passing win?

The [score comparison](values/README.md) uses `--scores` with the same pilot trace.
In all five switches to passing the best carry lost value.
The selected pass stayed level four times and lost value once.
In the reverse switch both improved and the carry gained more.
Pick any eligible teammate to inspect the scores in the case viewer.

## When did the sightings matter?

The [timing comparison](windows/README.md) uses `--windows` with the same pilot trace.
Only one of six switches was reproducible with the first 250 ms of updated defender observations alone.
The later part alone reproduced all six on these recorded paths.
Move the split in 50 ms steps to inspect the two histories at a fixed decision time.
This cannot show whether delaying a look would improve the pass.

## Which plan reached the strike?

The [execution audit](execution/README.md) uses `--execution` with the same trace to follow both receivers from kickoff.
All 16 pairs that struck a pass towards the same teammate had identical first pass request times.
In the remaining pair the request moved 750 ms earlier and the intended teammate changed.
Select any initial or replacement choice to see its requests and the command at contact.

## What if the player has to wait to glance?

The [delayed glance comparison](delay/README.md) uses `--delay` with the same trace.
After waiting 250 ms, the player could still ask to look inside in 62 of 90 approaches.
Both versions struck a pass in the same 19 situations.
The only substantial change in strike time came with a different intended teammate.
Step through the immediate and waiting timelines to compare the request, the change in sight and the strike.

## Was the same opponent seen earlier?

The [individual sighting comparison](sightings/README.md) uses `--sightings` with the same trace.
In 54 of 90 approaches the early glance brought at least one initially hidden rival into view sooner.
Of 137 such sightings, 127 left matching records by the last shared observation.
In the large change of target, the opponent who changed the recorded choice was visible only with early access.
Choose a rival in the viewer to follow the separate observations.

## Did the earlier updates change the pass?

The [live comparison](omissions/README.md) withheld selected rival updates while the receiver kept looking.
Across 54 approaches, removing 598 updates of opponents seen sooner left the timing of all 17 first pass requests and 15 strikes unchanged.
In a separate comparison, removing five sightings of an opponent visible only with the early glance changed one pass.
The earlier strike went to a different teammate.
Neither pass produced a direct reception.
Use `--omissions` with the folder from `--sightings` to inspect all 90 approaches.

## What if the receiver has the same number of looks?

The [matched comparison](matched/README.md) keeps the first or last sightings of the same opponents.
Later readings gave more accurate positions.
All 14 paired strikes in the main comparison went to the same teammates at the same times.
Moving two readings per rival later added one strike in a separate comparison.
Direct receptions stayed the same throughout.
Use `--matched` with the folder from `--sightings` to inspect each observation and both resulting plays.

## Why did the player switch from carrying to passing?

The [choice comparison](components/README.md) found three switches from carrying to passing on the fixed recorded path.
In all three, the best pass kept the same score while the best carry became riskier.
In one, changing just how recently the player had seen the defender was enough to reverse the decision.
Use `--components` with the folder from `--sightings` to examine the choices and try changing one field at a time.

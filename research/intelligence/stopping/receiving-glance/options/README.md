# What changed the passing options?

Updating the observed defenders changed the estimated offside line.
After 250 ms this alone explained 24 of 74 added options.
Seven more needed new information about both teams.
Updating only the teammate records explained the other 43 gains and all seven losses.

The [receiving pilot](../README.md) found no extra direct receptions.
The comparisons here explain which teammates entered or left consideration.
They cannot say that a particular sighting caused an earlier strike.

## Same incoming play, four views

This [follow-up](protocol.md) used the already inspected pilot.
We kept the observer, ball and physical movement fixed.
After each fixture ended, we asked the [original chooser](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/visibility.ts) which teammates qualified using the original records, just the updated teammates, just the updated opponents, then both updates.
The chooser still used its own tests for age, minimum distance and the estimated offside line.
With the line filter disabled, switching opponents never changed the list.

| Press | Delay | Situations changed | Added | Teammate only | Defender only | Both required | Lost |
|---|---|---|---|---|---|---|---|
| 0.64 | 50 ms | 8 / 52 | 8 | 6 | 2 | 0 | 1 |
| 0.86 | 50 ms | 3 / 38 | 3 | 3 | 0 | 0 | 0 |
| 0.64 | 250 ms | 31 / 52 | 52 | 28 | 19 | 5 | 2 |
| 0.86 | 250 ms | 17 / 38 | 22 | 15 | 5 | 2 | 5 |

Each outlet counts once per observation.
Multiple options can change together.
No gain or loss could be explained equally well by either update alone.
Of the 24 defender-only gains at 250 ms, 17 teammates were freshly visible in both views, five qualified from memory and two were freshly visible only with the glance.
A new sighting and an added option need separate counts.

## Check against the pitch

Both views could estimate a line in all 180 comparisons.
At 50 ms the estimate was closer to the physical line in 12 of 90 situations, unchanged in 77 and worse in one.
At 250 ms it was closer in 47 and unchanged in 43.
The 31 gains that needed opponent updates at 250 ms came from 23 situations with a closer estimate.
At press 0.64 these spanned six openings and at 0.86 they spanned four.

All 12 changed options at 50 ms and all 81 at 250 ms met both position checks at that instant.
This includes the options the glance lost.
The checks need at least two metres from the ball and an onside position.
They do not measure a clear lane, the best target, the line at contact or whether a receiver will control the ball.

## Two plays to inspect

In opening 78700000 at press 0.64, home 9 decided to receive at 9.05 s.
A quarter second later, home 11 was 10.42 m into the attacking half, in sight in both views.
The estimated line moved from 6.53 m to 11.35 m.
With the actual line at 15.78 m, the update removed a mistaken exclusion.
Neither version struck a pass in the three-second window.

In 78700006 at 0.86, home 9 decided to receive at 20.45 s.
Updating only the opponents moved the line from 1.47 m to 9.66 m and would have admitted home 11.
The glance also left that teammate's last observation 0.90 s old, beyond the chooser's 0.60 s limit.
Both original lists therefore excluded home 11.
This was the one offsetting change at 250 ms.

## Reproduce

Use the [pilot instructions](../README.md#scope-and-replay) to obtain its verified `openings.jsonl`.
Keep the trace from the original run if available.
Run from the repository root with Bash, Git, Node 24.13.0 and Python 3.12.
Fetch the comparison revision if missing and replace PATH/TO with the pilot folder.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 87b95e0dd84beaa79ef53ba926f3184ca113627f
bash research/intelligence/stopping/receiving-glance/reproduce.sh --options PATH/TO/openings.jsonl
```

Open `report.html` in the new folder.
The original pilot command still runs separately.
The [saved counts](results.json) include each opening and both pressing instructions.
The command also saves `pairs.json` with observations identified by opening, press, side, player, trigger tick and delay.
For each changed outlet, `metres` gives the current distance from the ball and `forward` gives the player's position in metres from halfway toward the attacking goal.
Compare it with `line.actual`.
The physical checks happen after the private comparisons and never enter a player decision.

The [recount](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/options/recount.ts) checks the incoming trace, all 38,432 original frames, both private views and both original lists.
It regenerates only the original paths.
The independent receiving decisions and outcomes in the report come from the pilot trace.
No new opponents, training or policy selection.
These are eight development openings, 78700000 through 78700007, against one unfamiliar squad on 356cf8e with the 4d02730 receiver.

One low-priority worker on macOS arm64 took 67.62 s (64.15 CPU seconds).
A clean rerun took 57.43 s (57.29 CPU seconds).
Retaining the physical measurements took 63.40 s (61.23 CPU seconds).
All 180 original comparisons and the aggregate counts stayed identical.

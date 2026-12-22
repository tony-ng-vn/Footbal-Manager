# Off-ball commitment and response

This offline benchmark observes the standard 11v11 match for 60 seconds per start.
Only the runner in the match chooses what to do.
No result here establishes whether a footballer intended to cancel a run or should have pressed.

## Run from the checkout you want to measure

Use Node 24 or newer.
Keep one unchanged copy of this directory and set `P` to its absolute path if comparing another checkout.
The engine comes from the current directory.
The commands below show the payloads for a single worker.
Use the project process wrapper and shared resource limiter where applicable.

```sh
P="$PWD/research/phase1/validation"
D="$PWD/artifacts/phase1-validation"
mkdir -p "$D"
node --test --test-concurrency=1 "$P"/*.test.ts
node "$P/bench.ts" development > "$D/before.json"
node "$P/witnesses.ts" > "$D/witnesses.json"
```

The baseline tests include historical examples and negative controls for the original engine.
Only run them on the reference checkout.
After changing the engine or moving to another checkout, keep the same absolute `P` and `D`.

```sh
node "$P/bench.ts" development > "$D/after.json"
node "$P/bench.ts" development > "$D/repeat.json"
cmp "$D/after.json" "$D/repeat.json"
node "$P/bench.ts" compare "$D/before.json" "$D/after.json"
```

A comparison exits 1 for an unmet screen, including an unchanged baseline.
Check the JSON for the failed criteria.
An exception indicates incompatible inputs or a broken run.
Reports include hashes of the scorer, fixture, recorded players, ball, restarts, score and ordered events.
A digest covers the observed trajectory and cannot establish equality of every hidden state.

The six historical starts are development data.
Use `validation` in place of `development` for a separate fixed check after freezing a candidate.
It uses four starts, both ends and two away plans, with defensive line and press set to -3 m and 0.40 or +5 m and 0.95.
Both directions belong to one seed and can be mirrors.
Previously inspected cases are regression cases for future work.
There is no command for the reserved final panel.

## What changes the verdict

- The descriptive audit uses consecutive one-second displacements of 3 to under 5 m each, centred on integer seconds.
  The ball must be on the 105 by 68 m pitch and move over 1 m in each second.
  At all three samples, an outfielder must be over 5 m from the ball and at least 3 m from other outfielders.
  A turn is a change in course of at least 60 degrees.
  The report shows the original halving target separately.
- A quiet window also requires continuous clearance on all 41 samples, settled play before or at the start and no opposing contact, stoppage or confirmed change of team.
  A disputed ball breaks the quiet interval until another settled event.
  An isolated course change on a turnover, on either side, is exempt.
  The primary return measure keeps the incoming speed band and counts an outgoing chord of at least 1 m turned through at least 135 degrees.
  This catches slowing through a reversal.
- A confirmed loss is a change of team between successive control events in live play.
  Each control requires actual contact and sustained proximity in the engine.
  On the last sample before the event, choose the losing side's nearest outfield teammate other than its previous controller.
  Report runners already within 5 m or farther than 23 m separately.
  Time the others to first entry within 5 m of the moving ball, up to 3 s.
  Stop before a regain or stoppage.
  Censored chances remain in the rate denominator and are separate from observed misses.
  Entry is assisted when that runner is closer than their starting spot would be to the same ball at entry.
  Lagged and stationary tracks are measurement controls only.
- For every opponent, halve the median per-seed quiet return rate, reduce the pooled return rate and avoid increasing the quiet two-leg turn rate.
  Preserve at least 80% of quiet incoming windows and response chances.
  For both entry measures preserve the success rate and limit the increase in median successful time to 0.20 s.
  Where both assisted entries share the same starting fixture, actors, loss time and starting gap, also cap median paired delay at 0.20 s.
  A null shared result means there was no such pair.
  Changed opportunities remain in the opening-level comparison.
  Missing denominator or timing evidence cannot establish improvement.
  These are provisional screening rules, not human performance standards.

## Tracking controls

Use the two anonymized [Metrica Sports sample games](https://github.com/metrica-sports/sample-data).
Supply an existing directory with `met_1_Home.csv`, `met_1_Away.csv` and their game 2 equivalents as `R`.
Supply the original event CSVs named `Sample_Game_1_RawEventsData.csv` and `Sample_Game_2_RawEventsData.csv` under `E`.
These optional tools never fetch data.

```sh
node "$P/tracking.ts" "$R" "$AUDIT/raw.zip"
node "$P/tracking.ts" "$R"
node "$P/recoveries.ts" "$R" "$E"
```

The first command reads archived paths with `unzip -p` and mirrors the corrected audit's 1 Hz sampling phase.
The second uses six fixed one-minute passages per game starting at 300 s and then every 900 s.
On a common 5 Hz clock it tests 1 s versus 0.2 s legs at the same centres, joint missing-data masks, and a centred three-point mean using identical padding.
Both players and ball use a centred pitch in metres.
The first column pair per team is assumed to be the keeper.
Unavailable samples are never interpolated.
The two masks reuse the same simulated starts.
Windows overlap and matches are not tactically matched.

The last command joins provider recoveries to preceding opposite-team losses, ignoring intervening challenges.
It requires agreement within 0.4 s of the recorded loss end and within 2 m of the tracked ball at recovery.
It uses the same physical proximity check at native 25 Hz, with 2 s of preceding tracking and up to 3 s of uninterrupted follow-up.
The illustration is the first qualifying opportunity in each game, regardless of result.
Provider recoveries are separate from simulated control events.
Ball proximity can change through the runner's prior motion or the ball's motion alone.

# Team 8. Independent off-ball validation

The frozen benchmark is ready for local candidate comparisons.
It measures quiet reversals separately from changes during turnovers, physical contests and uncertain control.
It imposes no runtime turn penalty.
No candidate has passed this benchmark yet.

## What a player did

In seed 2201, away-6 had a fresh ball sighting and requested support at tick 81.
Away-11 struck a pass at tick 94, step 1, fraction 0.841012.
Home-10 closed from 4.048 to 1.304 m in the half second before the receiving decision.
Away-6 touched the ball at tick 121, step 0, fraction 0.094478 (6.050787 s), asked to chase at 122 and reached settled control at 6.708333 s.
The first selected episode came from 77 pass strikes, 57 direct receive touches, 34 under closing pressure and 32 with a prior support request and fresh sighting.
See [witnesses.json](witnesses.json) for actual positions, targets, private ball age, speed, touch and subsequent control.

- The 83167 home-2 reversal at 9-11 s was 171.455 degrees.
  A remote contest makes this an unsettled case.
  Treating it as an established mistake would reward ignoring a valid cue.
- In 2204, away-11 reversed 175.849 degrees at tick 280.
  The change from home-8 to away-9 control at 14.866667 s puts it in a transition window.
- In 2201, opposite-flank away-3 reversed 166.536 degrees near tick 1160, 55.31 m from the ball.
  The first quiet example was home-5 at tick 920, 167.168 degrees.
  Quiet means the screen found no nearby or turnover explanation.
  Other tactical reasons may exist.
- The first at-risk response was home-6 in 2201.
  After away-7 controlled at 23.983333 s, home-6 came within 5 m at tick 485, 0.266667 s later.
  He was still requesting support at tick 480.
  Action labels do not determine credit.

## Frozen baseline

| Panel | Starts / runs | Audit turns | Quiet turns | Quiet returns | Median return rate by seed | Settled losses | Assisted entries | Median assisted entry |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Development | 6 / 6 | 36/101 | 22/55 | 36/203 | 17.1971% | 29 | 4/16 | 0.541667 s |
| Compact | 4 / 8 | 47/145 | 22/88 | 29/323 | 8.0272% | 33 | 9/20 | 1.016667 s |
| Advanced | 4 / 8 | 47/151 | 19/60 | 34/262 | 10.8252% | 47 | 9/16 | 0.225000 s |

Each opening lasts 60 s on the current 11v11 path, with no changes to player decisions or physical steps.
Development uses 2201-2205 and 83167.
After freezing, 9858100-9858103 faced both away plans from both ends.
The validation panel has four unique starts across both opponents.
Repeated directions and overlapping windows are correlated.
The compact away plan uses line -3 m and press 0.40.
The advanced one uses +5 m and 0.95.
All other inputs come from the reference fixture.

The audit counts changes of at least 60 degrees across two one-second displacements, each 3 to under 5 m.
The primary return check requires quiet play throughout 41 samples, the same incoming band, then at least 1 m back at 135 degrees or more.
This found 24 reversals excluded by constraining both speeds.
The original audit target is a diagnostic.
Only quiet windows affect the commitment verdict.

A turnover requires consecutive settled controls by opposing teams during continuous play.
The six development openings had 69 changes of last touch but only 29 changes of settled control.
Fix the nearest losing outfielder other than the previous controller on the last pre-event sample.
Thirteen were already within 5 m.
Of the 16 remaining, six entered in 3 s, five missed and five were cut short by regain, whistle or clip end.
Their raw successful median was 0.912500 s.
Four contributed positive distance relative to their stationary start.
Compact had 13 already near, seven misses and four censored.
Advanced had 31 already near, six misses and one censored.
Censored cases remain in rate denominators.
These times describe entry, not the onset of a conscious reaction.

## What failed and why the checks changed

[feedback.json](feedback.json) records the baseline, eight measured attempts and the frozen validation.
[protocol.json](protocol.json), [gate-plan.json](gate-plan.json), [reference-plan.json](reference-plan.json) and [witness-plan.json](witness-plan.json) record the selections and decision rules.

- The corrected [audit](audit.json) reproduced exactly from the saved paths and tracking.
  The six simulated matches had 2,959/10,454 isolated turns and the two tracking games had 19/11,516.
  Centring players and ball on the same 105 by 68 m pitch matters.
- Shortening both legs to 0.2 s yielded 0/311 simulated and 0/473 and 0/471 tracked turns on the fixed passages.
  This rejects an instantaneous-turn interpretation.
- On a common 5 Hz grid the tracked ball was absent at 645/1,806 and 910/1,806 samples.
  Missing ball data can include stoppages.
  Requiring complete joint windows left 21/58 and 17/43 simulated turns against 0/257 and 0/245 tracked.
  On identical padded support a three-point centred mean changed 21/57 to 18/56 and 17/41 to 14/38 simulated, against 0/241 and 0/232 filtered tracking.
  [Matched counts](matched.json) reuse the same six simulated openings per mask.
  The keeper column is assumed and provider preprocessing is unknown.
- A stationary runner would have entered in five of six successful development cases.
  Delaying the recorded runner by 0.5 s moved the raw median only 0.004167 s but delayed all four shared assisted entries, median 0.375 s.
  One new assisted entry appeared as the ball approached.
  Both delayed and frozen controls failed the acceptance screen.
  These track perturbations leave the recorded ball unchanged.
- The [Metrica Sports sample data](https://github.com/metrica-sports/sample-data) include synchronized tracking and public [Game 1](https://github.com/metrica-sports/sample-data/blob/master/data/Sample_Game_1/Sample_Game_1_RawEventsData.csv) and [Game 2](https://github.com/metrica-sports/sample-data/blob/master/data/Sample_Game_2/Sample_Game_2_RawEventsData.csv) events.
  The first eligible Game 1 case was Away-Player18 at frame 8581, entering after 1.40 s and only 0.16 s ahead of his stationary spot.
  In Game 2, Home-Player7 covered 3.418 and 4.335 m in the preceding seconds at 27.50 degrees, then entered 0.16 s after the interception at frame 8344, only one 25 Hz sample ahead of his starting spot.
  Of 36 annotated recoveries, 21 paired with a loss, 16 aligned spatially, 13 had complete prior tracking and nine required closing.
  Four entered, three missed and two were censored.
  See [recoveries.json](recoveries.json).
  Provider annotations, including a header sequence, cannot calibrate the engine's ground control rule.

## Reproduction and transfer

Worktree `$EXPERIMENT_CHECKOUT` is on `t3/phase-1-independent-movement-benchmarks` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The only new source is under `research/phase1/validation/`.
[validation.patch](validation.patch) includes the README, seven source files and three test files.
The scorer reads the match from the current working directory.
A candidate does not need a copy of the patch to be scored.
No gameplay changes, dependencies, commits, pushes, pull requests, coordination writes or other agents were involved.

Run in Bash from this isolated worktree.
These commands write fresh verification output to a new ignored directory.
The supplied evidence files stay unchanged.

```bash
set -eu
W=$EXPERIMENT_CHECKOUT
O=$PHASE1/validation
cd "$W"
P="$W/research/phase1/validation"
D="$W/artifacts/phase1-validation"
R=/tmp/fmreview/real
A=~/Downloads/Football-audit-fa0d8af
X=$(mktemp -d "$D/recheck.XXXXXX")
run_validation() {
  ~/.local/bin/agent-process run --name phase1-validation --ttl 600 -- python3 "$O/../slot.py" "$@"
}
shasum -a 256 -c "$O/freeze.sha256"
run_validation shasum -a 256 -c "$O/inputs.sha256"
run_validation node --test --test-concurrency=1 "$P"/*.test.ts
run_validation node "$P/bench.ts" development > "$X/development.json"
cmp "$X/development.json" "$O/development.json"
run_validation node "$P/bench.ts" validation > "$X/validation.json"
cmp "$X/validation.json" "$O/validation.json"
run_validation node "$P/tracking.ts" "$R" "$A/raw.zip" > "$X/audit.json"
run_validation node "$P/tracking.ts" "$R" > "$X/matched.json"
run_validation node "$P/recoveries.ts" "$R" "$D" > "$X/recoveries.json"
run_validation node "$P/witnesses.ts" > "$X/witnesses.json"
run_validation node "$O/anchor.mjs" > "$X/anchor.json"
run_validation node "$O/controls.mjs" > "$X/controls.json"
for name in audit matched recoveries witnesses anchor; do
  cmp "$X/$name.json" "$O/$name.json"
done
dep=/tmp/fm-review/repo/node_modules
run_validation node "$dep/typescript/bin/tsc" --noEmit --strict --skipLibCheck --allowImportingTsExtensions --target ES2023 --module NodeNext --moduleResolution NodeNext --typeRoots "$dep/@types" --types node "$P"/*.ts
```

The optional reference checks use four existing local tracking CSVs plus two small provider event CSVs kept only under ignored artifacts.
The event files have the provider's original filenames.
Their source links are above and [inputs.sha256](inputs.sha256) identifies all seven inputs.
The core score needs only the checkout and Node 24 or newer.

For integration, keep the shell variables above and set `CANDIDATE` to the approved checkout root.
Run development first.
Use the separate validation command after freezing the candidate.
Verify the repeated JSON before interpreting either result.

```bash
cd "$CANDIDATE"
score_candidate() {
  run_validation node "$P/bench.ts" "$1" > "$X/$1-candidate.json"
  run_validation node "$P/bench.ts" "$1" > "$X/$1-repeat.json"
  cmp "$X/$1-candidate.json" "$X/$1-repeat.json"
  run_validation node "$P/bench.ts" compare "$O/$1.json" "$X/$1-candidate.json"
}
score_candidate development
# Only after candidate freeze, run score_candidate validation.
```

An unchanged case correctly returns exit 1 for no improvement.
A mismatch of scorer hash or fixture inputs raises an error.
For each opponent, halve the median per-seed quiet return rate and reduce the pooled rate while keeping quiet two-leg turns from increasing.
Retain 80% or more of quiet starting opportunities and at-risk response opportunities.
Neither physical nor runner-assisted entry rates may regress.
Median successful times and the median delay on shared assisted entries may worsen by at most 0.20 s.
Unmatched events are reported and remain in the opening-level rates.
A null shared comparison gives no matched-event evidence.
Inspect any new misses, altered opportunity mix and uncontrolled tactical reasons before integration.

## Verification and remaining scope

The study started at 05:14 UTC on 2026-12-22 and the code froze at 05:33:25 UTC before validation.
The Node 26.15.0 runs used one limited job at a time.
The ten [focused tests](tests.log) and strict TypeScript check passed.
Two development runs took 2.274 and 2.271 s.
Two independent-panel runs took 5.731 and 5.649 s.
Each pair matched byte for byte.
The 50,591-byte patch passed a clean baseline index application check, a reverse check and an isolated restoration whose development JSON matched exactly.
[freeze.sha256](freeze.sha256) covers the ten TypeScript files.
The last read-only coordination head was `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
All existing review orders were done and none addressed validation.

The final range 9841000-9841099 remains untouched.
Treat these development and four validation starts as inspected for future changes.
The next decision is whether a frozen controller improves the quiet runs while retaining timely cover under both opponents.
A short opening screen cannot establish full-match realism.
The larger unseen comparison, blind observer study, browser checks and full project release suite were outside this offline prototype.

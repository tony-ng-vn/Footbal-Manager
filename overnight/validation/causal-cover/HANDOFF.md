# Can the defender test catch a false improvement?

Use the repaired measure to reject a lost response and to diagnose what changed.
It cannot establish that a new controller is safe.
No movement controller was changed, imported from another project or evaluated for acceptance.
The reserved final starts stayed sealed.

On 2201, freezing home-6's previous support request passed the original movement and time checks.
The new comparison rejects that substitution even in a stress test where quiet returns drop from 36 of 203 to zero.
On a new reversed-end play, holding the previous request reached five metres 0.55 s earlier and lost the touch and regain.
Across 33 new chances, zero provided a clean required recovery for the 0.20 s test.
There was one such recovery across the six historical openings.

## Run another clean candidate

Use Node 26 and the existing local limiter from this exchange.
Run the following command with the path to the candidate root.

~~~sh
bash $PHASE1/validation/causal-cover/candidate.sh /absolute/path/to/clean/candidate
~~~

The [launcher](candidate.sh) checks the shared slot and runs the [scoring commands](score.sh) from the supplied root with the restored external scorer.
It writes source.log, development.json and compare.json to a unique temporary directory whose path it prints.
It does not apply a patch or edit the candidate.
The reference is the [verified stock development report](verified/development.json).
No seed argument is supported.
The fixed game interface requires a 20 Hz decision clock and six motor steps per decision.
An incompatible observation, movement or match interface must be investigated separately.
A failure without a comparison report is not a football verdict.

Read both the original checks and the matched safety result in compare.json.
An exit of 1 with a report means a failed original gate, a rejected response or inconclusive safety.
An exit of 0 warrants independent evaluation only.
An unchanged reference exits 1 because commitment has not improved.
The [stock run](verified/score.log) matched all 49 confirmed observations across the first two runners and retained the single protected response with zero delay.
The shared payload was run on stock and the launch scripts were syntax checked.
A different clean controller remains untested.

## What the original score missed

Before editing a scorer, [the reproduction](reproduce.mjs) matched the supplied audit's prefix, private view, entry and 61 samples per arm on the unmodified benchmark.
The intended rejection [failed](baseline-red.log) as predicted.
See [full precision evidence](baseline.json) and [the five matched control runs](verified/controls.json).

Home-10 lost settled control to away-7 at 23.983333 s on 2201.
Home-6 was 5.631 m away at the previous sample and was already moving.
The original recovery clock starts at the loss, with its first sample at tick 480.
The first clear private view was tick 482, after support at 481.
The computed request changed to press.
Holding that previous request suppressed delivery of the revision.

| Intervention | First 5 m entry | After loss | Old event check | New result |
| --- | ---: | ---: | --- | --- |
| Stock | 485 | 0.267 s | Pass | Protected |
| Keep prior support | 487 | 0.367 s | Pass | Reject |
| Keep support target and call it press | 487 | 0.367 s | Pass | Reject |
| Request a stop each decision | 533 | 2.667 s | Fail | Reject |
| Skip the fresh ball update once | 485 | 0.267 s | Pass | Unmatched |

The two reported 0.555 m credits are equal after rounding.
The values were 0.5547399408 m for stock and 0.5551230045 m for held support.
The old credit compares with the stationary starting point as the ball moves.
It cannot tell which request moved the player.
Relabelling support left the trajectory unchanged.
Omission left a 0.40 s old ball track and moved the first qualifying view to 483.
Pairing that view with 482 would measure a different opportunity.

The [report-level stress test](verified/stress.json) kept original fixtures and unchanged denominators and set quiet returns to zero on a copy.
It then substituted the real held or renamed response one at a time.
Both copies passed the old aggregate and failed the repaired check.
This isolates a weakness in the test using artificial improvements.
It says nothing about the size of a gain available to a motor.
An isolated four-tick delay passed, five ticks failed, and a missing entry with sufficient follow-up failed.
A changed clock, velocity, gait or private threat, missing view or insufficient follow-up gave inconclusive evidence.
A separate [temporal counterexample](temporal-red.json) initially gave credit for movement occurring after arrival.
The [corrected order](temporal-green.json) requires revision before visible separation, no later than the entry for that separation.

## Which player reacted?

The [method and thresholds](scorer/research/phase1/validation/causal-cover/README.md) distinguish the first fresh joint sight, the issued movement request, the measured body change and the subsequent football outcome.
Both arms start with the same runner, prior request, facing, velocity, gait, ball, observed threat, opponents and clock before the intervention.
The observed opponent is verified offline and never supplied to a player as hidden truth.
Travel heading, facing and gaze are separate.
On historical first-runner sightings 18 of 25 faced the threat, only four travelled toward it and 13 were facing it while travelling outside the 30-degree cone.
Standing still has no travel heading.

- On 2201, omitting only the new opponent track left a 0.05 s memory and no measured change over three decisions.
  Withholding just the new ball update instead changed the requested target by 3.514 m and facing by 0.505 rad at tick 482.
  The actual and omitted bodies separated by at least 0.02 m by tick 484.
  After 0.50 s stock was 1.298 m closer than continuing and 1.340 m closer than stopping in the [recorded-world replay](body.json).
  Yet it was 0.064 m farther than after that single missed update.
  The new movement mattered, but this particular sight did not improve closing.
- On 2205, the second runner away-11 saw home-7 at 888 while first-ranked away-10 showed no measured request contrast at its own sight at 882.
  Away-11 changed the target while the action still read support, diverged physically at 890, and was 0.853 m closer than holding and 0.311 m closer than after missing the update.
  Changing only the perceived carrier's side shifted the first target by 0.832 m and the next by 5.462 m, with 0.718 m less closing under that [synthetic observation](shirt.json).
  This supports a response to the observed threat without proving a regain.
  Away-11 had no touch in that interval.
- On 2204 home-4 and 2205 home-6, the request changed with peak displacement of only 0.00012 and 0.00248 m respectively.
  [Velocity and facing](orientation.json) also stayed below the separate reporting thresholds.
  These are measured decisions without a measurable body response under the declared tolerances.
- On 2205, after a pass at 59.028 s, away-10 changed the request at 1183 and separated at 1185.
  It ended 0.109 m closer than with the release update omitted, while the actual ball gap grew from 6.688 to 9.694 m.
  A relative gain against a moving ball did not establish interception.
- On 2201 away-9 had already improved the gap by 0.321 m against continuing by 10.65 s, before confirmed loss at 10.90 s.
  The sight was already present at the edge of the lookback, so onset is unknown.
  On advanced 9858201 at the positive end, away-6 observed home-9 before loss, revised at 773, separated at 776 and gained 0.705 m versus holding and 0.052 m versus omitting.
  This too was ongoing at the first early sample.
  Neither is a reaction timed from a later confirmation.

A clean new screen receives separate credit without approaching the ball.
In the [controlled lane exercise](lab.json) the stock brain and motor moved from 0.900 to 0.533 m off the interior lane on both ends while remaining over 6.02 m from the ball.
The benefit over omission was only 0.0207 m against a 0.020 m cutoff.
[Offset checks](offsets.json) found that starting at 0.75 m gave just 0.0128 m extra, and starting at 1.05 m left a 0.572 m gap beyond the 0.55 m reach.
An occupied lane at 0.35 m earned no new credit.
No clean new screen appeared in the natural panels, and geometric cover cannot show a pass was prevented.

A stopped runner also crossed five metres in the fixed world at tick 498 after contact with away-8.
At that tick the free stopped runner had zero speed and was still 5.124 m away while the constrained replay was 4.981 m away.
The free stopped branch entered at 533.
[Interaction evidence](push.json) motivated comparing each arm with the same body moving alone.
The scorer excludes contact-dependent displacement from clean movement credit and retains actual contacts in the separate free play record.

## Frozen challenge

The [protocol](protocol.md) and [challenge](challenge.md) were locked before running starts 9858200 through 9858203.
The [preflight](preflight.log) and [freeze record](freeze.log) checked the holdout ledger, local research, exchange plans and related research directories for overlapping reservations.
These four unique team 8 development starts were reserved locally.
Each used both ends and both altered away plans for 16 one-minute replays.
Compact used a line of -3 m and press of 0.40.
Advanced used +5 m and 0.95.
The repeated ends and opponents share their underlying starts.
They are four clusters, and all are now development evidence.

The original [turn and entry definitions](scorer/research/phase1/validation/README.md) remain intact.
The [audited summaries](summary.json) retain per-opening denominators, missed opportunities, event keys and every reason for exclusion.
A chance is the original first runner starting outside five metres and at most 23 m away.
An assisted entry is one where that runner was closer at the crossing than their initial position would have been.

| Panel | Turns per eligible window | Quiet turns | Quiet returns | Losses | Already near | Chances | Entries | Assisted | Censored | Missed | Protected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical | 36/101 | 22/55 | 36/203 | 29 | 13 | 16 | 6 | 4 | 5 | 5 | 1 |
| Compact | 39/132 | 16/62 | 21/289 | 43 | 28 | 15 | 4 | 3 | 2 | 9 | 0 |
| Advanced | 44/154 | 21/73 | 31/295 | 43 | 25 | 18 | 7 | 7 | 4 | 7 | 0 |

Of the ten new assisted entries, seven followed a change of threat, one lacked a joint sight and two had no clean advantage over controls.
Of the 33 chances, 24 had a clear sight, 14 of those ended at a strike before 0.50 s and only ten had complete isolated follow-up.
See [every chance and gap](verified/gaps.json).
The two clean first-runner gains from a single post-loss update were both home-10 at tick 103 on compact 9858200, once from each end.
The player was already inside five metres on both, facing and travelling toward away-7.
The target changed, body separation appeared at 104, and the gap improved by 0.320 m versus omission and 1.668 m versus continuing.
These are two observations of the same initial play, with no new required recovery.

The following counts use all selected runners, including those already near.
Each cell gives opportunities, observed cues and complete half-seconds in that order.
For passes the first number counts actual passes.
Requests and body changes count observed contrasts even when their later consequences were cut short.
The last column gives clean distance benefits and adverse distance changes from the post-loss update.
An adverse distance change is not a tactical failure by itself.

| Opponent and runner | Early | Confirmed | Release | Confirmed requests | Body changes | Benefit / adverse |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Compact first | 43 / 38 / 10 | 43 / 37 / 18 | 26 / 25 / 21 | 8 | 4 | 2 / 0 |
| Compact second | 43 / 36 / 12 | 43 / 31 / 15 | 26 / 24 / 20 | 9 | 0 | 0 / 0 |
| Advanced first | 43 / 37 / 14 | 43 / 33 / 15 | 24 / 21 / 16 | 7 | 3 | 0 / 3 |
| Advanced second | 43 / 39 / 16 | 43 / 33 / 12 | 24 / 23 / 17 | 15 | 7 | 0 / 1 |

The [detailed readout](verified/readout.json) separates missing ball observations, missing opponents, unclear joint views, interruptions, early onset uncertainty, release observations, lane availability and adverse changes.
Distance benefits also require improvement against the previous request, a stopped body and a fixed starting point.
Adverse contrasts use a distance loss of at least 0.02 m against omission on complete isolated observations with a changed request.
The two columns do not exhaust the observations.

## What happened when play continued

For each opening use the first eligible original runner before inspecting the outcome.
Separate kickoff replays hold the previous request or omit one fresh ball update.
The incoming history, non-focal simultaneous decisions and private information outside that update must agree.
The other players and ball then evolve freely.
Eleven openings qualified, six compact and five advanced.
Compact 9858201 and 9858202 at the positive end, both ends of advanced 9858202 and the positive end of advanced 9858203 had no eligible case.

- The first compact opening on each end yielded away-9 at tick 511 and away-10 at 576 respectively.
  The first had minimum gaps of 6.189 m in stock and 9.078 m when held before a regain, and the second missed in both with 12.210 m minimum gaps after rounding.
- The first advanced opening on each end yielded home-6 at 192.
  On the positive end stock entered at 213 while the held runner stayed at least 5.674 m away before a regain.
  The original threat had already changed after tick 193.
  On the reversed end both were interrupted outside five metres.
  On reversed advanced 9858203, holding away-6 instead added an entry at 640 where stock missed.
  The total number of advanced entries stayed at one despite exchanging which incident succeeded.
- On reversed compact 9858203, away-9 saw home-11 at 335 after away-7 lost control at 16.75 s.
  The prior and actual requests both initially read press.
  Holding the prior request entered at 346 instead of 357, giving 0.550 s instead of 1.100 s.
  Both branches shared the pass at 17.681 s.
  Stock reached a 0.637 m minimum gap, touched the ball at 18.558 s and regained control at 18.758 s.
  Held movement reached only 2.872 m and had neither event through 19.75 s.
  This is a counterexample to rewarding faster proximity.
  The stock entry came after the pass and its original movement credit was negative, so this is outside the protected timing set.
  The intervention held later requests too, so it does not identify a particular initial update as the cause.

Across the 11 pairs, holding changed the common-window ball and event streams in eight, while omission did so in two.
The held runner lost the one observed touch and the defending team lost one of four regains.
Omission retained the touch and the four regains.
These describe short interventions and cannot rank controllers.
See [compact replays](verified/compact-free.json) and [advanced replays](verified/advanced-free.json).

### Correction after freezing

The [follow-up audit](timing-audit.json) failed on seven alternatives.
The original free replay stopped 8 to 33 ms before the three-second boundary for those non-entries and reported a censor.
The [correction plan](round18.md) changed acquisition only.
The revised replay acquires through the boundary and excludes events and positions beyond it.
[All 22 alternatives](verified/clock-audit.json) were replayed from kickoff through their required boundary with the same selected runners.
Seven censored labels became misses, with no other change except the acquired final tick.
Selection, movement criteria, original scores, entry times, touches and regains did not change.
The frozen reports remain at the top level and corrected replays are under verified.
Use the frozen source with the frozen reports and the corrected scorer with verified/development.json.
The fingerprints intentionally differ and a mixed comparison is refused.

## Reproduction and scope

The worktree is $EXPERIMENT_CHECKOUT.
The branch is t3/phase-1-independent-movement-benchmarks at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The new work in that checkout is under research/phase1/validation/causal-cover only.
The first validation handoff, patches and original diagnostic remain intact.
No git index change, commit, remote write, install, extra session or gameplay change was required.

- [validation.patch](validation.patch) is self-contained against fa0d8af and includes the original eleven files and the eleven new files.
- [increment.patch](increment.patch) adds just the new scorer, documentation and tests to the first validation patch.
  Use one path or the other.
- [Patch verification](pack.json) records equal full and incremental Git trees, reverse application to the base tree, restored file hashes and the unchanged first patch hash.
  Both paths used a private index and temporary object directory.
  The [external scorer](scorer/research/phase1/validation/causal-cover/cover.ts) was restored from this verified tree.
- [Frozen combined patch](frozen-validation.patch), [frozen increment](frozen-increment.patch), [instrument lock](freeze.sha256), [plan lock](plans.sha256) and [separate clock correction](clock-correction.patch) preserve the exact audit trail.
- [Feedback](feedback.json) records attempts, failures, commands, outcomes and next decisions.
  The original reports are [development](development.json), [compact](compact.json) and [advanced](advanced.json).
  The [verified comparison](verified/compare.json) and [readout](verified/readout.json) use stock development regenerated after the correction and identify both fingerprints.

The original and new [combined suite](suite.log) passed all 15 pre-freeze tests.
After correcting the clock all six [focused tests](test-corrected.log), including the new fractional boundary regression, and strict TypeScript checks passed.
All development fields except the version matched exactly across the two scorer versions.
All five control runs and the synthetic comparison suite matched identically.
The [verification log](verified/check.log) checks the frozen source and plans.
No full game suite or acceptance tournament ran.

From the stock worktree the following commands exercise the restored scorer without touching stored reports.
Use a fresh directory and one invocation per shared slot.

~~~sh
D=$PHASE1
C="$D/validation/causal-cover"
P="$C/scorer/research/phase1/validation"
K="$P/causal-cover"
OUT=$(mktemp -d)
run_cover_check() {
  "$HOME/.local/bin/agent-process" run --name phase1-validation-check --ttl 40 -- \
    python3 "$D/slot.py" env UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 "$@"
}
run_cover_check node --test --test-concurrency=1 "$K/causal.test.ts"
run_cover_check node "$K/cover.ts" controls > "$OUT/controls.json"
run_cover_check node "$K/cover.ts" development > "$OUT/development.json"
run_cover_check node "$K/cover.ts" compare "$C/verified/development.json" "$OUT/development.json"
~~~

The last command intentionally returns 1 on unchanged stock.
Use the same wrapper with the documented compact, advanced or free commands for development reproductions only.
The original challenge used the frozen tree and the clock audit reran each selected prefix from kickoff.
The [CPU ledger](cpu.jsonl) includes failed checks and the deliberately failing controls.
The work started 2026-12-22 at 09:28:50 UTC.
The [resource check](receipt.json) records elapsed time, CPU through the measurement and verification stages, and the longest batch before the last receipt.
The local guard caps admission at 115 metered CPU seconds, leaving 10 seconds for overhead within the 125-second budget.
All measured work used the one-slot low-priority limiter.

## Interpretation and next test

[FIFA's defending practice](https://www.fifatrainingcentre.com/en/practice/elite-sessions/out-of-possession/defending-as-a-unit.php) motivated looking beyond the nearest runner to an outlet screen.
[FIFA's counter-pressing session](https://www.fifatrainingcentre.com/en/practice/elite-sessions/transition-to-defending/preparing-and-executing-counter-pressing.php) motivated a separate release clock.
[Bekkers on pressing intensity](https://arxiv.org/abs/2501.04712) motivated checking movement direction as well as position.
These sources do not calibrate this instrument's engineering tolerances.

A required recovery needs a stock entry with positive movement credit after a clear view from outside five metres, preceded by a new active request and achieved displacement versus holding.
Stock must beat continuing the old request before a changed threat, with a clean half-second movement advantage.
This protects a demonstrated movement response even when the particular sensory update did not by itself improve the gap.
Retain that evidence and at most 0.20 s of delay per exact match, as well as the original aggregate gates.
A demonstrated lost response rejects even if another number improves.
Absent or mismatched required evidence is inconclusive.
The screen cannot establish safety from zero matched recoveries.
A motor that changes earlier play may leave no identical later inputs, so full-match totals alone cannot repair the comparison.

Next, predeclare a fresh development sample of matched turnovers, including the strikes that truncate the current clock.
Keep the actual post-pass observations and evaluate them separately.
On the same incoming body and private state first prove that a frozen or stopped request loses credit while an already correct covering run is not penalized.
Then compare a clean candidate's response and free-play consequences with stock under those same conditions.
Do not open the reserved starts on this evidence.

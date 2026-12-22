# Supporting runs and the cost of arriving early

This is a local, rejected experiment on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Applying this study adds research files only.
The six small diffs are alternative experimental changes to one file in isolated scratch copies.
None should be applied to the game.
The r5 name here denotes the fifth revision of this new review.
It is unrelated to either of the two older controller experiments.

## What failed

Only 15 of 36 quiet returns kept a support request for all 41 observations.
Twelve of those lost an offer and ten changed or dropped an offer at an expired renewal.
The counts overlap.
A scheduled renewal, losing sight, a ball in transit, a moving role and switching jobs can produce different exits.
For example, the offer in 83167 moved before expiry during a contest.
A player on 2204 was still available when the offer disappeared.
A player on 2202 had reason to leave a newly risky lane.

A receiver who can stop on a short passing lane can sometimes let the ball come to them.
The corridor rule in r4 reduced the return of 2204 away-8 from 1.19 to 0.51 m but left only six at-risk cover opportunities in its development panel.
The r5 room check won a narrow diagnostic ranking and failed both held-out opponents.
On 9853501 its early braking cost the original arrival in both orientations even when changing only the focal runner.
A lost arrival does not prove a lost pass.

In 2201 home-6, repeating the previous support command at the first clear sight of an opposing carrier still reached the 5 m radius just 0.10 s after the genuine response.
Both entries received physical assistance credit.
Measure the fresh cue, the first revised request and the actual body movement together.
Retain cases with no fresh evidence separately.
No whole-match, statistical or human realism claim follows from these passages.

## Sources and design

The supplied [HELIOS receive intention](https://github.com/helios-base/helios-base/blob/master/src/player/intention_receive.cpp) reading suggested distinguishing arrival from expiry.
The supplied [FIFA midfielder practice](https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/position-specific-training/individual-actions-developing-central-midfielders.php) suggested changing which pressure can be observed with the ball unchanged.
These are analogies from the supplied reading notes.
No external code or constants were imported.
The primary evidence here is the actual [decision]($EXPERIMENT_CHECKOUT/artifacts/run-review/stock/src/eleven/decisions.ts), [offer]($EXPERIMENT_CHECKOUT/artifacts/run-review/stock/src/eleven/offers.ts), [reach estimate]($EXPERIMENT_CHECKOUT/artifacts/run-review/stock/src/small-match/perception/reach.ts) and [motor]($EXPERIMENT_CHECKOUT/artifacts/run-review/stock/src/small-match/movement.ts) at the pinned commit.
The [protocol](protocol.md) fixes the score and panels.
The [runner checks](branches.md) were specified after diagnosis, before r1.
The timer in the original offer evaluator is untouched.
No controller sees the scorer, outcome, fixture key or private beliefs of other players.

The four text fixtures are byte-for-byte copies of the independent validation owner's frozen bench.ts, danger.ts, motion.ts and passage.ts.
The combined SHA-256 is 6d3ad9e96fb0747baccbd3383d72a6adfac8c5ca59fc161bc428a723e3ad0152 in that order.
Only hash-checked scratch copies execute.
The validator accepts its own public panels in compare().
For the historical panel, the study asserts the same checks and matched assisted results as compare().
For the new panels it uses the identical capture, score and summary functions, checks fixture identity and mirrors the gates locally.
There are no runtime imports of study files.

## Reproduce in a new ignored directory

Use Node 24 or newer, Git, tar and Bash from the repository root.
No package installation or service is needed.
Use the allowed shared process wrapper for each computation on a shared machine.
In this project, set PHASE_DIR to the existing coordination folder containing slot.py.
On a separate machine use its equivalent serial resource guard.
Do not start a new run without capacity for it.
The study writes new evidence once and refuses to overwrite it.
The research runner requires the pinned Git object and uses git archive without switching the user's branch.

~~~bash
set -eu
P="$PWD/research/phase1/intent/run-review"
mkdir -p artifacts
export RUN_REVIEW_DIR="$(mktemp -d "$PWD/artifacts/review.XXXXXX")"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1
run_review() {
  "$HOME/.local/bin/agent-process" run --name phase1-intent-review --ttl 150 -- \
    python3 "$PHASE_DIR/slot.py" "$@"
}
run_review node "$P/prepare.mjs" stock
(
  cd "$RUN_REVIEW_DIR/stock"
  run_review node ../frozen/bench.ts development > ../stock-dev.json
)
run_review node "$P/diagnose.mjs"
run_review node "$P/measure.mjs" stock dev
run_review node "$P/focus.mjs" stock dev
run_review node --test --test-concurrency=1 "$P/study.test.mjs" "$RUN_REVIEW_DIR/stock/tests/eleven-shape.test.ts"
~~~

The deliberately failing stock probe reports a missing useful stop.
Run it separately with the following command.
A false check returns status 1, which is research evidence.
Check that JSON was produced before interpreting any failure.

~~~bash
run_review node "$P/probe.mjs" stock
~~~

With the same variables, reproduce an individual revision by setting N to r1, r2, r3, r4, r5 or r6.
Use each once before selection.
The diffs are independent and each starts from the pinned stock controller.
The probe passes only on r4.
The r1 screen-angle regression also fails the existing shape suite.

~~~bash
N=r1
run_review node "$P/prepare.mjs" "$N"
run_review node "$P/focus.mjs" "$N" dev
run_review node "$P/measure.mjs" "$N" dev
~~~

Run the optional probe and shape checks separately because earlier revisions deliberately preserve failures.

~~~bash
run_review node "$P/probe.mjs" "$N"
run_review node --test --test-concurrency=1 "$RUN_REVIEW_DIR/$N/tests/eleven-shape.test.ts"
~~~

After all six development comparisons, freeze before selection and again before the new opponent checks.
The study selects r5 only for falsification and refuses to treat a passing development run as a failure.
The loops run separate serial admissions and stop if one is declined.

~~~bash
run_review node "$P/select.mjs" lock
for name in stock r1 r2 r3 r4 r5 r6
do
  run_review node "$P/measure.mjs" "$name" selection
done
run_review node "$P/select.mjs" choose
for name in stock r5
do
  run_review node "$P/focus.mjs" "$name" selection
done
for group in compact advanced
do
  for name in stock r5
  do
    run_review node "$P/measure.mjs" "$name" "$group"
    run_review node "$P/focus.mjs" "$name" "$group"
  done
done
run_review node "$P/audit.mjs"
run_review node "$P/observation.mjs"
run_review node "$P/report.mjs"
~~~

The JSON in review.json summarizes the check, the per-seed changes and the same-prefix trials.
The smaller panel summaries separate lost, rescued and unmatched successes.
The first loss in a fixture is chosen before knowing the intervention outcome.
Here that means the first eligible at-risk loss with a full second of prior play.
The paired run starts use the first arrival and cancellation by tick for the first listed direction of each seed.
Run focus.mjs only after the stock evidence for that panel exists.
The check uses the prefix of frames and events, the physical state at intervention and the focal private view.
It warms both brains before switching requests, so it does not establish equality of hidden policy state.
In autonomous matches, support pairs require the same player and tick plus equal observed histories of players, boots, requests, ball and restart.
Turnover keys require the same actors, event time and initial gap.
After divergence, unmatched outcomes remain in the rates.

For an independent repeat use a fresh RUN_REVIEW_DIR with the stock and r5 preparation commands, then measure stock followed by r5 in each of compact and advanced.
Compare the four report, support and summary triples byte for byte.
All starts in this study are now inspected.
The independent final range was never opened.

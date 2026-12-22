# Can a runner settle in useful space without ignoring a turnover?

This is a local study of fa0d8af952a83b95c6d4e3617247448be6d6aa90.
It began on 2026-12-22 at 06:01:51 UTC.
The wall limit is 65 minutes, with a maximum of 160 CPU seconds in short serial runs through the shared low-priority limiter.
Keep previous rounds 5 and 10 unchanged and out of the baseline.
There is no runtime change outside a scratch copy of decisions.ts.

## Question and starting point

Does losing a previously useful offer account for quiet reversals, and can a player accept an open receiving area while still reacting to danger?
First reconstruct the original private decisions and the achieved motion at 20 Hz, with the existing six motor steps per tick.
Start with the first published quiet example (2201 home-5, centre 920), the first at-risk loss (2201 home-6, tick 480), and the unsettled 83167 home-2 passage at 200.
Count the kinds of request on every development return.
Find the first quiet return where the player actually supports through the turn and loses an offer, or report that none qualify.
Treat a confirmed loss as different from a last touch.
Use the recorded action, exact target, sight age, phase, offer and motion for explanation, never as world truth supplied to the decision.

## Comparisons

Run paired first minutes of the same 11v11 fixtures with identical input, coach, sight, legal limits, gait and ball.
Vary only private support targeting.
Start with a spatial rule conditional on a player being available in the observed lane, guided by the diagnosis.
Test at least four measured revisions, preserving adverse cases and a counterexample.
Do not introduce a timer, slow everyone or bypass the decision, motor or referee.
Check a blocked lane, missing evidence, fresh defensive response and opposite direction where applicable.

Use the frozen validation scorer unmodified.
The primary endpoint is its quiet return rate on incoming 3 to under 5 m one-second displacements, followed by at least 1 m back through 135 degrees or more.
Record absolute counts, per-seed median, both-leg quiet turns, excluded contexts and entry after actual losses.
Inspect speed opportunity changes, support starts, arrivals within 1 m of the original request, reversals of that request, changes of job, achieved one-second projection, and passive receive touches.
Use the earlier support-start definition (at least 3 m/s, 2.5 m to go, 45 degrees, over 5 m from ball, at least 3 m from others, one second between starts per player).
Report newly successful and lost arrivals on aligned starts.
Count gains and lost successes on identical settled losses by time, actors and initial gap, separately from unmatched events.
After trajectories diverge, the same seed and tick alone do not establish a paired success.
Use common-prefix runner-only branches as a second check of actual motion and at-risk losses.
A stationary-track negative control should fail to contribute to entry.

## Data and selection

- Historical hypothesis data are 2201-2205 and 83167 with the reference setup, including the unsettled case.
- Selection data are 9853400-9853405 with the reference plans, alternating home direction starting at +1.
- A frozen challenge uses 9853500-9853503, both directions with a compact opponent (line -3, press 0.40) and advanced opponent (line 5, press 0.95).
  Use no new variants after opening this challenge.
  Directions share the same seed.
- Do not use the earlier team's reserved panels or the independent final range 9841000-9841099.

Require the frozen screen per opponent, including halved median per-seed quiet return rate, improved pooled rate, no worse quiet turn rate and at least 80% of quiet and at-risk chances.
Preserve raw and runner-assisted entry rates and allow at most 0.20 s longer medians, including shared assisted entries when observed.
No reduction in running opportunities counts as a rescue.
Reject a mechanism that simply ignores a new job or loses confirmed cover through persistence.
Prefer the simplest alternative passing development and selection, with no net losses of matched support arrivals or assisted cover.
If none passes, freeze the best diagnostic challenger for falsification only, ranking by pooled quiet return rate among variants retaining at least 80% of quiet opportunities and support starts on development and selection, breaking ties by lost matched successes then smaller diff.
A failing development screen stays failed regardless of further evidence.
Reproduce a frozen run exactly, verify application on a clean index and report sparse comparisons or blocked work.
There is no promotion or claim about a full match or human realism.

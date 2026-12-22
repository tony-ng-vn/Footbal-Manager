# Should the dry pass forecast be included?

Written before running the evaluation, on 2026-12-22 UTC.
Start 06:19:13 UTC, stop by 07:34:08 UTC.
Ceiling 160 CPU seconds including checks, with 150 as the working cap.
Use one admitted low-priority process at a time through run, Node 24 single threaded and no installations.
Only this checkout, its ignored artifacts and this exchange folder are writable for the study.
No gameplay changes, tuning or sharing of hidden world information.

## Comparison

Use four separate source exports of fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Verify the two frozen patch hashes against the owner's receipts.
Compare forecast minus reference (original ground) and both minus turf (shared ground) separately.
Also show turf minus reference, both minus forecast, both minus reference and the interaction.
These are complete interventions on both squads including the coaches and off-ball offers.
Report both teams, and focus the decision on team 0, the unchanged possession plan.
No inference from diverged match play about a particular player technique.

Use only six historical starts for the opening replication, 83167 and 2201-2205, first 30 seconds with follow-up.
Check the recorded 15 second digests on 83167 and 2201, and exact A/A repeats.
Account for incoming play and subsequent actions of 83167 away-6, 2201 away-9 and 2202 home-10.
Only actual pass strikes initiate observations, including weak kicks and restarts.
Use native 11v11 streams at 20 Hz, six physical steps per decision.
Record real ball coordinates and speed at contacts, action and decision tick, event times, ball samples after release, and interruptions.
Limit to short passages and complete first minutes with six seconds of extra tape for follow-up.
Do not count releases in the follow-up period as minute attempts.
Verify the same physical start within every paired fixture.

## What counts

For every actual strike tagged pass, independently find the next physical foot, next engine control (the existing 0.2 s proximity diagnostic), next powered strike, and next deliberate action.
Require the last to be a strike with a current positive pass, carry or shot request.
A passive impulse with that request or residual swing with a different command is insufficient.
Follow from release through four seconds or a stoppage.
A strike at first contact is a possible one-touch continuation and can start another row.
Keep every impact.
Group equal times within 1e-9 s independent of array order.
Mixed contacts are contested.
Do not turn coincident impulses into a later action.
Stop at out, goal, infringement, restart or half boundary.
Preserve no event in a complete window as unknown and a truncated tape as censored.
Track actual opponent restarts separately from unresolved passes.

Primary loss is the opposing next deliberate action or a restart awarded to the opponent before such action, excluding scoring restarts.
Use all pass strikes as the denominator.
Also report opponent next action alone, first control or deliberate strike, first control alone, and next foot.
Identify whose contact is followed by a reversal, separating grazes from a settled interception that was itself lost.
Report same-passer recoveries separately.
Completion requires another teammate's next deliberate strike without an earlier opposing settled control or settled return to the passer.
Keep clean and deflected completions distinct, other recoveries, and a stricter same-recipient diagnostic.
Count progress only where an actual teammate made the next play.
Use the first contact of that actor's final uninterrupted run of touches to that play, relative to release in attacking x metres.
Sum signed and positive-only metres per minute, including zeros for empty minutes.
Also measure visits within 20 m of goal by controlled or deliberately struck balls, shots, and open receptions (nearest defender more than 4 m from the receiving body at the next decision frame).
Track completed short relays (up to 13 m, teammate next passes), intended and actual recipients, and linked attacking progress.
Stress windows of two and six seconds, control sensitivity, restart exclusion, unresolved worst cases and leave-one-start-out.
The 13 m split complements the existing pressured outlet study.
Do not assign a winner based on first touch, more attempts or a longer simulated flight alone.

## Matched decisions

Expose the existing pure kick selector to the research harness in memory.
Record each fresh choice on the actual private belief, run memory, preferences and scoring function before committing it.
Price the same options through both original and forecast selectors with no future labels or world observations.
Compare selected player, aim, action, speed, availability, time and meeting point, including shorter relay candidates.
Check the identical selector against the issued choice and uninstrumented replay.
Pair only within the same decision input.
Include snapshots from both policies but never pair two diverged tapes by time.
Distinguish model availability from a physical reach check under an ideal square strike and from the actual result.
If possible run a separate matched one-decision intervention on the first qualifying changed open-play choice per selected development game.
Use an exact prefix replay, no invented motor state, one substituted choice and the stock rules thereafter.
Count unchanged, ineligible, unexecuted and unmatched cases.
Do not use an improved lab time as evidence of retention.
No alternative policy in a free-running arm.

## Challenges, holdout and rule

Record the initial trial followed by at least three feedback-led challenges.
Use development and challenge seeds from RESERVED.md.
Vary opponent instructions and role geometry, reverse ends and include both kickoff sides.
Use two prospective opponent configurations with the unchanged home team and away player profiles.
For low press use the intensity roles with press 0.35 and line -3.
For the second assign the away team the complete possession plan, retaining away abilities.
The standard intensity fixture is the historical and transfer reference.
Use the same seed across opponents and arms.
Counterbalance orientation within four-seed blocks (++--) and pair both orientations in the challenges.
Additional mirrored variants count as the same start.
Never count a pass, player, time window, alternative policy or opposite end as a new independent seed.

Set the prospective size before opening using CPU cost of completed validation blocks only.
Use a consecutive multiple of four from 9865500, up to 40 independent starts, allowing 20 percent cost headroom and final checks.
Use at least 12 complete independent seeds for inference, otherwise inconclusive.
Freeze source, definitions, validation result and exact seed manifest in the exchange folder before any confirmation.
Do not change the method on confirmation.
If blocked, keep partial evidence and disclose missing pairs.
Report two-sided approximate 95 percent paired intervals by seed, using seed jackknife for ratios of totals.
Point estimates are descriptive when intervals are wide or few starts contain events.
Separate the two opponent panels and the two ground conditions.
Require a positive lower limit for signed completed attacking metres per minute and an upper limit of at most +5 percentage points for immediate loss in each panel on the unchanged home plan.
Also require no point loss of positive-only or open-reception metres and no observed breach of the turnover ceiling for either team.
Check that any gain is robust to action definitions, unresolved outcomes, and omission of one start.
Call reproducible harm only with the interval wholly beyond the adverse boundary and corroboration across conditions.
Inconclusive evidence does not justify including the forecast.
This cannot certify a 90-minute game, human realism or the broader 100+100 attack audit.

## Motivation

[Spearman, sections 3.1.1 to 3.1.3](https://static.hudl.com/craft/downloads/SSAC2018_Beyond_Expected_Goals.pdf?mtime=20180327111214) separates reaching, ball flight and control.
That distinction prompted separate foot, control and powered-action endpoints.
[Accessible space](https://github.com/jonas-bischofberger/accessible-space) distinguishes pass risk and attacking options gained.
That prompted per-minute attacking progress alongside completion and risk.
No external model, data or probability is used in play.

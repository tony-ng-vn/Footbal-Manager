# Does a longer look help predict the lane when the pass leaves the boot?

The [fixed horizon study](../../motion-window/README.md) found a better forecast after 250 ms when the player kept a 200 ms observation alongside the most recent 50 ms of movement.
The [timing pilot](../README.md) found that passes often leave later than expected.
If the benefit survives real variation in preparation time, an extra observation should help predict how close a defender will be to the intended pass when it leaves the boot.

## Keep the game and the request fixed

Use the same eight development openings 78600000 through 78600007, side assignments and initial press of 0.64 and 0.86 as the timing pilot.
Both press settings use one unfamiliar squad with adaptive coaches.
Replay the [same engine](https://github.com/tony-ng-vn/Footbal-Manager/commit/356cf8e22269e303346fb2deef01e34242e87a97).
Use the existing checks on every physical frame, private view, decision, coaching change, impact and event.
Require identical timing records, including all 310 eligible requests, before comparing errors.
The original trace has SHA-256 `896c625fb2ec14597394131be40988b498a8a9fc93c512437e34613aff7bffd6`.

Use only each passer's private memory.
When a player asks for a pass, fix the segment between the ball they see and their requested aim.
Use only opponents seen now, 50 ms earlier and 200 ms earlier without a restart or a gap in the observation sequence.
Score exactly that set, including those who later go out of sight.
These opponents need not include the nearest opponent in the match.

1. **Recent** projects from the movement in the last 50 ms.
2. **Combined** adds the older reading to estimate acceleration from the two intervals.
   Reuse the [original estimator](../../motion-window/forecast.ts) with its speed and acceleration limits.
   Use the midpoint of the requested prediction interval when estimating the mean future velocity.
3. **Older** uses the 200 ms average alone.
4. **Still** holds the current positions fixed.

Compare the distance of the nearest included opponent to the original segment.
Keep the whole segment and its endpoints.
Do not clip the gap.

## Use the real strike to score the forecast

The main comparison starts at the request and projects for the time estimated by the native preparation function at that instant.
Use the timing pilot's `requestClean` group of 116 requests.
These are first requests for their choice, with that same pass held through an uninterrupted strike.
Use the identical strike for all four estimates.
Measure the actual gap at its recorded instant.
Use the [engine's movement rule](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/engine.ts#L171-L176) within the matched 120 Hz contact step.
Verify that the step belongs to the recorded player and strike.
No future intent, true opponent state or actual release time enters a player's decision.

Use two diagnostic horizons on exactly those requests.
First project 250 ms for everyone.
Then recalculate with the known time until impact.
This last calculation deliberately uses hindsight to separate movement error from a mistimed forecast.
In each case score against the same actual gap at the strike.
This differs from scoring the gap at a fixed 250 ms.

Report mean absolute error in centimetres for each press and together.
Count smaller, equal and larger errors for Combined against Recent.
Show each opening separately and the subsets under pressure, short under pressure and within four metres of the intended lane at the request.
Use the [original definitions](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/release-time/score.ts) of short passes and pressure.
Call differences in absolute error of at most 1e-9 cm ties to avoid counting numerical noise.
Also report the 106 clean cases without an interruption from the original choice to the request.
Include unscored requests, particularly missing strikes and unavailable observations, in coverage.
A miss has no strike time and no assigned gap.
Record the original delay and gap errors even on plays where the forecast is poor.

## Decision

Run the first opening before all eight.
Stop on any difference from the original timing records.
Use one low-priority CPU worker and up to 15 minutes for each run.
No fresh evaluation seeds, training or gameplay changes.
The original requests and release times are known.
Treat the results as a description of these fixtures only.
Look for a lower main error under each press with at least six contributing openings per press before recommending a larger test.
A better gap prediction alone says nothing about which pass should be played, how soon it should start or whether anyone will receive it.

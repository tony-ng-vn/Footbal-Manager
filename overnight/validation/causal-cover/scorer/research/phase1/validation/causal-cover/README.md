# Did the runner react to a loss?

This is a local measurement study.
Use it to reject an explanation that does not survive controls.
It cannot accept a controller.

Run the scripts from the root of the checkout to be observed, using Node 26 with no extra packages.
Keep the scorer in the validation checkout and set K to its absolute directory.
Use the project's shared process limiter for each command when on the shared Mac.
Redirect into a new directory.
The commands below show the payloads for that limiter.

```sh
node --test --test-concurrency=1 "$K/causal.test.ts"
node "$K/cover.ts" controls > controls.json
node "$K/cover.ts" development > development.json
node "$K/cover.ts" compare stock.json development.json
node "$K/cover.ts" compact > compact.json
node "$K/cover.ts" advanced > advanced.json
node "$K/cover.ts" free compact > compact-free.json
node "$K/cover.ts" free advanced > advanced-free.json
```

Generate stock.json with the same development command from the unchanged baseline before comparing another checkout.
The benchmark reads the game under the current working directory.
Keep the same version of this directory and its parent files on both sides.
The original scorer is hash checked.
A changed fixture or unknown instrumentation interface stops the comparison.
Each panel is fixed and no seed argument is supported.

## Selection

Keep the original [turn, entry and exposure diagnostics](../README.md) intact.
Use the first 60 seconds on 2201 through 2205 and 83167 to develop the measurement.
Four additional development starts 9858200 through 9858203 use both directions under each of two altered away plans.
Compact sets line to -3 m and press to 0.40.
Advanced uses +5 m and 0.95.
Other fixture inputs stay unchanged.
Repeated ends and opponents are clustered by seed.

For each change in settled control rank losing outfielders other than the previous controller on the final pre-event sample.
Rank one is the original runner.
Rank two tests whether a different player is responding.
Neither rank assigns the defender a task.
Keep missed observations, already-near athletes, interruptions and misses.

- A joint sight requires a fresh observed ball and winning opponent, under 0.9 m apart, closer by over 0.1 m than self and any remembered teammate after adding 2 m per second of track age.
  A closer or tied fresh rival makes the identity ambiguous.
  The winner is checked offline and never supplied to the player.
- Inspect up to 0.75 s before confirmation after the preceding control and last losing contact.
  Mark evidence already in progress at the left edge.
  End the early probe before confirmation.
  Inspect the first qualifying post-loss sight separately.
  Stop at another player's contact, a strike, change of control, whistle, clip end or three seconds after the loss.
- For the first opposing pass strike in that interval of possession, look for a fresh measured roll at least 1 m from release at 3 m/s or more within 0.75 s and before another touch.
  This has its own clock and may follow an earlier carry.
  A more favorable relative distance can still mean the ball is moving away.

## Evidence

[The in-memory adapter](game.ts) uses the actual formation, match, decisions, private sensor and motor of the measured checkout.
Two narrowly checked sites allow a brain wrapper and a skipped ball update in tagged modules only.
They do not edit the game.
The filtered observer keeps ordinary rolling memory when the update is absent.
Reconstruct one player's simultaneous inputs including contact feedback and coach changes and replay every preceding decision exactly.
Reject a carrier omission if removing an occluder also changes another observation.
The separate one-frame affiliation test changes only which side the observed carrier appears to play for.
This is an artificial test of sensitivity, never a real change of side.

[The motor probe](motor.ts) warms from kickoff and verifies positions, velocities, facing, plant, phase and swing against the actual match.
Compare the same runner against continuing the previous movement request, requesting a stop, and omitting just the fresh ball update.
In the omission arm feed the corresponding movement requests for at most three decisions, then return to the recorded requests.
Keep the actual swing, six movement steps per decision, same ball and recorded neighbours at every step.
A second replay with the same body alone identifies interactions that can push a runner across a threshold.
A trajectory forced against recorded neighbours is not a free match.

[The scorer](response.ts) compares the actual and omitted targets and wrapped facing at the cue and two subsequent decisions.
Use 0.10 m or 0.05 radians as the request threshold and at least 0.10 m of requested travel for an active revision.
A response to a particular cue must differ from both the prior request and the omission at the same decision.
The body must separate by 0.02 m after the measured request.
Report peak velocity and orientation changes separately, including turns of 0.05 radians or velocity changes of 0.10 m/s without measured translation.
Travel direction, facing and gaze are different fields.

At 0.50 s require 0.10 m better geometry than continuing, stopping and a stationary point for a new movement advantage.
For a benefit of this particular update, require a further 0.02 m advantage over omission.
Distances are control minus factual in metres.
A cut-short window or a displacement that depends on player contact cannot supply clean credit.
These are instrument tolerances, not measured human reaction norms.

[The screen check](opportunity.ts) selects one outlet before examining the response.
Use the nearest interior lane to an observed forward rival other than the carrier, at most 0.25 s old, 4 to 23 m from the ball.
Exclude keepers, projections within 1 m of either end and distances over 9 m from the lane.
Tie by ID and follow that same outlet.
A new screen must move inside 0.55 m of the interior segment from outside it.
This is the nominal control reach in the game's arrival estimate.
An invalid projection is missing.
Geometric cover does not establish that a pass was prevented.

[Free play](free.ts) repeats the entire match prefix and lets all decisions and contacts evolve.
For each opening use the first original at-risk runner with a clear cue, at least one remaining interval and a previous request without a swing.
Check the prefix, other simultaneous decisions and the private observation before tracing request, body, ball, events, touch, release and control.
The controls command also tests a renamed frozen request and an explicit stop.
It selects the first eligible historical example before inspecting its outcomes.
For a loss between frames, record through the first frame on or after the three-second boundary to verify follow-up.
Score only events and positions at or before the exact boundary, subject to earlier stops or clip end.
In the free report, last is the frame acquired for follow-up and lastLive is the last position used.

## Comparing reports

[The comparison](compare.ts) matches exact fixture, actors, event, clock, prefix, incoming body and gait, prior command and private threat.
It reports unused opportunities on both sides and gains and losses at each stage.
Once matches diverge, opening totals alone cannot identify a player delay.

Protect clean first-runner recoveries from outside 5 m where a revised request and achieved change precede or reach an original assisted entry before the threat changes and before holding would enter.
Keep the original 0.20 s safety margin on every such matched recovery, as well as the unmodified aggregate development gates.
Losing the demonstrated response is a rejection even if five-metre entry is fast.
Preserve newly established clean screens too.
A missing required pair, incomplete follow-up or no protected recovery gives inconclusive evidence.
A matched loss still rejects even if other pairs are missing.
An exit code of 1 from compare with a JSON report indicates failed or inconclusive safety or unmet original development gates.
Identical stock on development should fail the quiet improvement requirement.
Compact and advanced are measurement challenges with the old summaries and a paired safety diagnostic only.
Do not equate any exit code with controller acceptance.

## Design references

[FIFA's defending practice](https://www.fifatrainingcentre.com/en/practice/elite-sessions/out-of-possession/defending-as-a-unit.php) distinguishes a defender pressuring the ball from a second player blocking an outlet.
That motivated retaining a second observer and a separate lane measure.
[FIFA's counter-pressing session](https://www.fifatrainingcentre.com/en/practice/elite-sessions/transition-to-defending/preparing-and-executing-counter-pressing.php) also motivates checking a change of job after a pass.
[Bekkers on pressing intensity](https://arxiv.org/abs/2501.04712) considers motion and direction as well as location.
Here the matched motor and recorded velocity replace an inference from proximity.
These sources do not calibrate the thresholds.
See also the repository's [single observation check](../../../../tools/check-eleven-sight.mjs) for collateral visibility checks.

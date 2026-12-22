# Hold the pass forecast

**The result is inconclusive.**
Keep the original forecast in the next candidate, even if the shared turf correction is included separately.
The corrected dry-roll estimate was substantially more accurate.
On shared turf, the home team's immediate turnover rate was slightly lower in both matchups, but its upper 95% limits for extra losses were +8.61 and +9.59 percentage points.
Both exceed the +5 point safety limit.
The study establishes neither a reliable improvement in attacking progress nor reproducible harm.

[Decision checks](decision.json) | [Intervals](intervals.html) | [Full tables](EVIDENCE.md) | [Cases](CASES.md) | [Reproduction](VERIFY.md) | [Evaluation patch](delivery.patch)

## What changed in a minute

The comparison adds the forecast at a fixed ground setting.
Both sides use each intervention.
Home always uses its possession plan.
Low press keeps the away intensity roles with press 0.35 and line -3 m.
Equal gives the away team the possession plan and retains its player profiles.
A positive loss difference means more turnovers.
Brackets are approximate 95% paired intervals over 16 independent starts.
The figures below are for home.
Each arm has 16 complete first minutes per opponent.

| Opponent | Ground | Losses before and after | Change in loss, points | Change in completion, points | Change in net metres/min |
| --- | --- | --- | --- | --- | --- |
| Low press | Original | 15/95 to 18/78 | +7.29 [-2.18, +16.76] | +3.87 [-6.47, +14.21] | -5.81 [-13.21, +1.59] |
| Equal plan | Original | 30/109 to 13/90 | -13.08 [-24.38, -1.78] | +11.81 [-7.13, +30.76] | -2.52 [-9.50, +4.46] |
| Low press | Shared | 18/93 to 18/102 | -1.71 [-12.02, +8.61] | +1.45 [-15.53, +18.44] | +0.37 [-9.72, +10.45] |
| Equal plan | Shared | 25/116 to 23/117 | -1.89 [-13.37, +9.59] | +3.74 [-10.61, +18.09] | +1.76 [-6.78, +10.30] |

Against low press on shared turf, nine more attempts produced the same 18 losses.
Against the equal plan on original ground, the improved completion percentage came from the same 61 completions in fewer attempts.
Progress fell in that comparison despite the clearest home turnover reduction.
In the 12 starts first opened after the logging repair the estimate was -14.13 points [-29.93, +1.67], with the interval crossing zero.
In the low-press fixture on shared turf, the away team's turnover rate fell by 14.00 points [-26.24, -1.76].
That is a genuine favorable signal for the other team, with a -0.77 m/min point change in its progress.
It did not generalize to the other matchup.
Neither loss nor progress had a clear interaction between turf and forecast.

The [frozen rule](PROTOCOL.md) requires the lower progress limit above zero, the upper loss limit at most +5 points, no point decrease in positive or open metres and no observed team safety breach.
It must hold separately for both grounds and both opponents.
No comparison passes even the necessary numerical conditions.
A single favorable subgroup or an improved lab estimate cannot satisfy that rule.
The [full factorial tables](EVIDENCE.md) include both teams, turf alone, both changes against reference, interaction and uncertainty.
The decision concerns the forecast only.

## Does the old first-contact alarm survive?

The six original half-minute openings reproduced the earlier opponent-first counts in all four variants.
The rows shown here include both teams and use a four-second follow-up for outcomes.

| Arm | Passes | Opponent first foot | First opponent control | Opponent first control or commanded strike | Opponent next action | Loss with awards | Completed | Unknown |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Reference | 45 | 5 | 8 | 6 | 7 | 7 | 28 | 5 |
| Turf | 44 | 5 | 5 | 6 | 9 | 9 | 27 | 4 |
| Forecast | 51 | 9 | 7 | 8 | 10 | 10 | 35 | 5 |
| Both | 47 | 12 | 5 | 6 | 11 | 12 | 28 | 5 |

Adding the forecast on shared turf raised opponent-first contacts by 14.17 points in these openings.
Only seven of those 12 opponent-first contacts became losses.
Three stayed with the passing team through a graze, one was regained after opposing control and one had no decisive play.
Five other passes were lost after a teammate touched first.
The first control-or-strike comparison is -0.87 points, opposing next actions are +2.95 points and including one offside award makes losses +5.08 points.
That last adverse point estimate did not recur for home on shared turf in confirmation.

Across all 1,578 confirmation releases, 304 had an opponent first foot and 307 were lost.
The similar totals hide different plays.
Only 206 overlapped.
The passing team played next in 44 cases, comprising 37 kept grazes, one other kept contact and six regains after opposing control.
The remaining 54 were 48 unknowns, five non-losing exits and one contest.
Another 101 losses began without an opponent first foot, including 90 after a teammate touched first.
There were 47 losses after a teammate even reached the control diagnostic.
Of the 305 opponent next actions, 56 were immediately followed by the original team acting again by six seconds from release.
These remain immediate turnovers.
The [interception ledger](AFTER.md) keeps those later returns separate.

The 1,578 passes produced 975 completions, including 47 deflected completions and 31 one-touch plays.
Nineteen of those one-touch plays were passes themselves.
The original passer touched the ball again on 89 attempts, was the very next foot on 51 and took the next deliberate action on 64.
Seven balls went out before another deliberate action, with two awarded to the opposition.
There were 213 unknowns, three contested next actions and no censored attempts.
The categories overlap.

The most useful falsifier is [2204, event 13](graze.json).
A defender with a pass request touches the ball 15 ms after release.
Away-11 settles it and passes, for +6.284 m on the incoming pass.
The [three requested reference passages](CASES.md) show away-6 completing then losing the next ball on 83167, away-9 touching before a loss on 2201, and home-10 recovering from two rapid passive touches and linking two completions on 2202.

## What the same observation can tell us

The selector comparison occurs before issuing a fresh action on a single actual private observation.
It holds the player's learned run estimates, options, preferences and value function fixed.
The live game always issues its native choice.
World positions, future events and the independent roll check never enter either call.
The counts below concern original-policy observations on both surfaces and both teams.
A separate check on revised-policy inputs is in [the tables](EVIDENCE.md).

- **Ideal feasibility.** Of 36,753 options, 6,489 direct targets were beyond the measured stationary square strike.
  The revised estimate eliminated all 6,489 false direct times while retaining 6,460 nearer meetings.
  It declined 29 complete routes, none short.
  On reachable direct targets, arrival within 0.25 s rose from 25,695/30,264 to 30,264/30,264.
  Late or unreachable proposed meetings fell from 1,644 to 92.
  These option counts are correlated and conditional on the observed request speeds.
- **Changed requests.** Of 5,003 fresh decisions, 2,213 involved a pass in at least one selector and 292 of those changed.
  There were 139 moves into passing, 104 out and 49 changes of teammate.
  There were 105 switches to a short choice and 74 away from one, including 21 long-to-short and eight short-to-long switches.
  Of 7,561 moved meetings, 727 were among 7,779 short options.
  The chosen kick stayed the same despite a changed meeting 107 times.
- **Actual execution.** The original policies selected 2,074 passes, activated 1,196 and struck on 799 selections including follow-up.
  Only 47 of their 793 in-minute releases came from a changed choice.
  In 28 more releases only the expected meeting moved.
  Of those, 17 reached the intended player first and the revised point was nearer in 14, farther in three.
  This conditional observation scores one recorded trajectory.
  It cannot tell us where a switched request would have gone.

The [single-choice experiment](FORK-PLAN.md) uses a separate exact replay from kickoff, switching one selector output with an identical prefix.
The three historical starts had nine selected pairs and no pair executed both requested actions.
In 32 validation minutes on two new starts, 121 of 1,143 pass-related choices changed.
There were 88 eligible switches, 33 ineligible, 58 eligible but unselected, and 30 tested.
Two fixtures had no eligible switch.
Of the 30 tested, 22 executed neither, two only the original, two only the revised and four both.
Thus 26/30 lacked a matching physical execution.
All four paired executions came from one start against low press.
Only one involved two passes.
That [short option](short-choice.json) led to a carry after a +2.005 m pass, while the original option gave the opponent control with no commanded next action in time.

A [separate exploratory check](CHALLENGE.md) conditioned on an actual release in validation and reused one of those cases.
Both alternatives executed in four of five selected pass-to-pass switches.
Two cases with both recipients passing again gave opposite results, +9.00 and -7.49 m of relative progress.
The latter reached the intended teammate more accurately but lost ground.
This selected check cannot repair sparse coverage or establish an average technique effect.
No alternate action was injected into any confirmation minute.
The free-running comparisons include divergent runs, offers, plans, physical execution and coaching.

## Challenges to both interpretations

- At six seconds the shared-turf home progress changes become -0.73 and -0.11 m/min, and loss changes become -7.18 and +1.49 points.
  At two seconds 70/102 and 84/117 combined-arm attempts remain unresolved.
  Replacing the next action with the first control-or-action gives -0.89 and +2.05 m/min.
  Excluding restart passes gives -2.07 and -2.05 points for loss, with progress still uncertain.
- With every unresolved case assigned adversely, the shared-turf home loss differences can reach +6.14 and +7.51 points before sampling uncertainty.
  Dropping a single start can reverse either shared-turf loss estimate.
  Home progress on shared turf was +8.47 and -7.74 m/min by end against low press, then -3.76 and +7.27 against the equal plan.
  The two confirmation orientations use different seeds, so this does not isolate a side effect.
- Short two-pass links rose from 6 to 12 and from 15 to 18 on shared turf.
  Forward links rose from 5 to 8 and stayed at 10, respectively.
  Open reception progress dropped by 1.92 and 3.69 m/min and stayed negative on every single-start omission, though both sampling intervals span zero.
  There were only five controlled visits within 20 m, two shots and no goals across all 128 minutes.
  No conclusion about scoring, a full match, human realism or long-run balance follows.

## How much evidence exists

Every attempt starts at an actual pass strike, including weak contacts and restarts.
The four-second search ends at a whistle or the first powered strike with a current positive pass, carry or shot request.
Earlier control, any powered strike and any foot are tracked independently.
The engine's 0.2 s control event requires a prior touch, low ball, less than 0.85 m separation and less than 1.6 m/s relative horizontal speed.
On 171 attempts a commanded strike or contest came before any recorded control.
An opposing next action or earlier opposition restart award counts as a loss.
Completion requires a different teammate to make the next deliberate play without the passer or an opponent settling it first.
Only completed passes earn signed progress, measured from release to the start of the recipient's last uninterrupted run of contacts.
Unknown outcomes stay in the denominator and count as neither a win nor a loss.

The [reservation](RESERVED.md) followed an overlap check.
The six historical starts, two stock starts and two mirrored validation starts total ten development and validation starts.
The [prospective roster](confirmation.json) adds 16 new starts, 9865500 through 9865515.
Each seed appears in eight minutes across two changed opponents and four independently exported arms.
There are 26 distinct starts in the entire project.
Repeated orientations, opposing teams, alternative branches, pass options and repeat runs never increase that count.
The 12-start strict subset is contained in the 16.
The acceptance range was never run.

[The original freeze](freeze.json) preceded any confirmation.
The first batch stopped on a one-choice, two-strike assertion after 27 recorded minutes.
No scores had been inspected.
The [repair](REPAIR.md) preserved all 27 files and left the roster, controller, scorer and interval code unchanged.
The [second freeze](freeze-v2.json) preceded the remaining games.
The strict 12 starts, 96 minutes and 1,175 releases give the same decision.
There were no missing paired minutes.
Intervals use ratios of totals for rates, summed metres per complete minute including zeroes, and a paired delete-one-seed jackknife with a two-sided Student multiplier.
They are approximate and individual.
The sample is underpowered for the joint decision.

## Next decision

Keep the forecast out of this candidate.
If the integration team retains shared turf, preserve its replay version separately.
For a new decision, freeze the exact integrated candidate, pre-size a larger fresh set for the +5 point bound and a meaningful gain in attacking metres, then rerun both opponents with paired reversals.
Keep the open-reception and linked-pass checks.
Include opportunities before selection so cancelled requests remain visible.
Use the current scripts for regression and a separately authorized new manifest for confirmation.
Leave the acceptance owner's reserved seeds to that owner.

The work stayed in $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Only research/phase1/delivery is new source.
[Commands, costs, hashes, failed attempts and checks](VERIFY.md) accompany the [round-by-round record](feedback.json).
There were no game edits, commits, installs, remote writes or releases.

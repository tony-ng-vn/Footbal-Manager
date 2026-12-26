# Pass and carry decisions in 11v11

## C1. Reproduce the development inventory

Run from the repository root with Node 26.15, Git and tar. Use a new output directory.
No npm packages, network access or archived working files are needed. The checkout
must include the history back to bfdffc11820ced27283b9441e97b5d12d69c3774.

    node research/experiments/decisions/run.mjs artifacts/decisions-c1

This is a frozen pre-calibration experiment. The runner extracts that revision to
a temporary directory and applies motor.patch there. The patch records the six
experimental source changes in the original shared-possession-value workspace,
including pass paths, perception and contact handling. The runner adds observation
and single-request substitution hooks there only. No game files are changed.
Do not apply the patch to a live branch.

Controls cover four previously examined seeds with both team orders, each for
180 seconds. Event hashes and player/tick identities in controls.json come from
the original controls. Menu hashes pin the corrected C1 replay including the
private belief, abilities, boot, observations, original ranking and active plan.
All eight event logs and all 48 original winner and alternative indices were
checked against the archived pilot. A mismatch fails the run. There is no cache.

## What was sampled

The player ranks actions from private information. A full ranking can occur during
an existing pass. Nine selected cases involve such reconsideration. Each record
keeps the incoming commitment and the plan still active at the full ranking,
including aim, deadline and swing state. The normal engine controls whether a
new request keeps the old deadline.

Inventory selection is retrospective. Group rankings by player between physical
contacts or stoppages using events delivered through the decision frame.
A touch at zero elapsed time after the command belongs to the next frame.
The old timestamp rule used five later observations at selection. The correction
adds one group without changing the 48 selections. Opening 44 at tick 463 guards
this boundary. A stricter grouping across repeated touches by the same player
is reported for sensitivity.

Choose a ranking per group by deterministic hash, order groups by a separate
hash, then take six per opening spaced at least six seconds apart. Later rankings
can affect which earlier cases are selected. This is a development sample, not
an estimate of live play frequencies. Keep both team orders and all branches for
a seed together. The sample has 32 midfield, nine defensive and seven attacking
third situations, with no keepers. The top opposite action inherits the existing
scorer's blind spots. Twenty alternatives have an unknown release forecast.
Unknown and infeasible forecasts remain distinct.

## Local evidence

- inventory.json records exclusions and counts. Of 1,983 full rankings, 1,857
  have a pass and carry, a winner in those families and six seconds remaining.
  There are 1,178 player/contact groups or 699 with the stricter grouping.
- scout.json contains the 48 private menus and audit metadata. Do not use
  rankings, group keys, simulation IDs or future evidence as predictor inputs.
- smoke.json records two additional paired replay checks from opening 44.
  Reproduce the whole prefix and the focal menu, change one request, and
  leave all players free to reconsider. At tick 215 the alternative requests
  away-11. The aim changes at 258 and the command at 259 still targets away-11.
  Away-10 touches the ball. The first touch does not establish intended delivery.

This package supersedes the two local timestamp-based collectors. Preserve raw
outputs locally. These checks establish replay fidelity only. No holdout,
training, live controller change or claim about human play is involved.

## C2. Paired requests

    node research/experiments/decisions/run.mjs artifacts/decisions-c2 --pairs
    node research/experiments/decisions/audit.mjs artifacts/decisions-c2

For every selected situation use the unmodified control as the original branch.
From kickoff replay the same fixture through the same player ranking and
substitute the highest scoring option from the other family exactly once.
Keep the physical state and all other players' initial commands unchanged.
Retain normal replanning. Also test one extra lower-ranked pass per opening.
Choose the first carry winner in the existing scout draw with at least two
scored passes, then hash the remaining pass indices and take the lowest hash.
These challenges reuse originals and must stay outside the 48 primary pairs.

Preserve the request, accepted plan, later winners of full rankings for the actor,
actual strike command and aim times, intended receiver at execution, and
chronological events. Four seconds from choice is the primary window and
six is follow-up. Stop attribution at the first non-play event, even when
the saved trace includes later events. Flag simultaneous contacts and
whistle-producing contacts for review. A deflection, a control signal and a
strike are distinct. Do not score a never-attempted pass as a missed delivery.
Keep event logs and all post-choice facts separate from the predictor input.

### C2 execution check

The audit follows each request until the first actor strike, intervention by
another player (including an incidental touch), stoppage or deadline. It skips
the actor's own unpowered contacts and settling controls. A new aim tick means
the aim was selected again. It need not mean a different pass or direction.
The audit flags collisions in event time involving another player or a whistle
at that first action. Raw records retain later events for separate analysis.

Across 48 pairs there were 48 pass requests, including 17 natural choices
and 31 alternatives. Within four seconds, 17 first strikes targeted the requested
teammate before interruption. Of those 17, only one kept the original aim tick.
Seven struck a pass toward someone else, nine struck under another action,
14 encountered another player first and one reached a stoppage. The six-second
follow-up gave the same breakdown. These are command and event associations,
not successful reception counts or evidence that carrying is preferable.
The eight additional pass requests are reported separately.

Keep the next actor's private options and follow-up tests for a separate study.
A useful sequence after a changed plan cannot validate the unattempted delivery.

## C3.1. Consequences from existing recordings

Measure each pair from the initial request, including changes of mind. Compare
the pass request with the carry request on the same private observation. Keep
the lower-ranked passes separate. Use four seconds as primary, six as follow-up,
ending at the first stoppage. No scores, trained weights or new simulations.

- Skip the actor's settling controls. If the actor strikes first, take the next
  control or strike, including their own. If another player controls or strikes
  first, record that immediately. Keep unresolved and stopped cases distinct.
- Measure elapsed time and signed upfield metres at that next play. Also record
  the last team control or strike before the opponent acts. Measure from the
  observed starting ball. Never substitute zero for an absent observation.
- Record the first opponent control or strike anywhere in the window, including
  after a teammate receives. Also check control alone. An incidental deflection
  is not possession. Flag simultaneous contacts. Do not infer an ordering for
  simultaneous decisive events by different players or a whistle on that play.
- Count observed follow-up actions, including repeated carries. A strike is a
  powered impulse and could come from a swing already underway. Neither it nor
  a control signal establishes possession at the deadline. C2 did not save
  the next player's private options. Testing those belongs in C3.2.

Run these checks on the C2 output. The report includes per-case evidence and
summary counts. Median values include their denominators.

    node --test research/experiments/decisions/consequences.test.mjs
    node research/experiments/decisions/consequences.mjs artifacts/decisions-c2 > artifacts/consequences.json

| Signal in 48 paired requests | Pass, 4 s | Carry, 4 s | Pass, 6 s | Carry, 6 s |
| --- | ---: | ---: | ---: | ---: |
| Actor controls or strikes next | 10 | 28 | 11 | 28 |
| Teammate controls or strikes next | 16 | 8 | 16 | 9 |
| Opponent controls or strikes next | 17 | 10 | 19 | 10 |
| Stoppage before the next play | 2 | 1 | 2 | 1 |
| Still unresolved | 3 | 1 | 0 | 0 |
| Any opponent control or strike | 20 | 13 | 25 | 15 |
| Any opponent control signal | 17 | 10 | 22 | 14 |
| Teammate plays before opponent at any point | 18 | 17 | 20 | 23 |
| Repeated carry strikes by the actor | 6 | 18 | 6 | 18 |

Only the first five rows partition the cases. Counts follow the initial request
even if the player later changes their mind. Four pairs had simultaneous touches
at four seconds and five at six seconds. None had simultaneous decisive plays.
The lower-ranked challenges gave an opponent a control or strike in four of
eight by four seconds and five by six. They reuse selected starts.

At four seconds the team played next in both branches in 26 pairs, only after
a carry request in ten, and in neither in twelve. Within those 26 pairs the
median pass-minus-carry differences at that play were -0.02 m and +0.01 s.
This comparison excludes losses and pending plays. The next play was observable
in 43 pass branches (median 1.86 s) and 46 carry branches (1.15 s).
Ten pairs saw opponent involvement only after requesting a pass and three
only after requesting a carry. There is no single measure of success here.

Repeated carries count at least two consecutive actor strikes marked carry,
allowing settling controls. In 12 of those 18 carry branches, the last team
play before opponent involvement or the four-second cutoff was level or
backward. Only one of the 18 got a teammate play before opponent involvement
by four seconds. Four did by six. In opening 45, home-5 at tick 1468 carried
back over ten metres, then the ball went out after 5.63 s. In opening 44,
home-7 at tick 1417 also retreated, but a teammate controlled at 5.81 s while
the alternative sequence had already conceded opponent control. Neither
example tells us whether a better exit was visible to the player.

## C3.2A. What did the player see next?

[Replay the private choices and inspect the results](options.md). Five of the
12 repeated carries without forward progress had two strikes with the same
aim before the player ranked options again.

## C3.2B. Did the carry improve the next pass?

[Compare the same receiver before and after a carry](timing.md). Of 12
unused forward requests after carrying, only one produced a strike to that
receiver before another player intervened. That pass hit a different teammate.

## C3.2C. Why did the player switch?

[Compare normal changes of mind with keeping an offered receiver](switches.md).
Of 27 departures, 22 followed a change in interception risk. Four followed
expiry while the original teammate still offered a lower-risk pass.

## C3.2D. Did the interception alert help?

[Replay one risk crossing at a time](risk.md). Skipping the alert produced
five clean deliveries to the requested teammate by six seconds. The same
number of plays reached any teammate first, with three gains and three losses.

## C4.1. Should a predictable roll preserve a plan?

[Compare main with a rolling forecast in 24 paired openings](stability.md).
Repeated carries increased in 16 openings. Players reused a carry plan for
349 repeat strikes instead of two. Clean deliveries declined. Keep the
production rule while investigating when a strike should retire a plan.

## C4.2. What happens when a strike clears its plan?

[Compare the four plan rules](completion.md). Clearing stopped kick reuse
but also changed how players pursued the next touch. Opponents played
next after 41.4% of carries with both changes and 13.4% on main.

## C4.3. Can the player follow a touch without repeating the kick?

[Separate the first recovery step from pursuit](pursuit.md). Pursuit
restored much of the lost control. Repeated carries returned even with
fresh choices. All three experiments reduced clean passes against main.

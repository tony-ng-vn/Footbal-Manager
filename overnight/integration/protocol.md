# Team 9 Player Lab protocol

This is a read-only replay experiment at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The start time was 2026-12-22 05:13:54 UTC.
The question is whether a viewer can follow one supporting player into a contested reception and trace a real request, movement, contact and subsequent action to the same match.
The baseline is the existing 11v11 match, its recording and its Touchline camera.
The first change is a clipped lab view linked to one player and those recorded outcomes.
Choose each subsequent change from the previous measurement and write the plan before running it.
Allow up to 600 seconds per job, one worker, two shared slots, no hardware GPU, and short prefixes of at most 24 seconds per opening.
Aim for one to two hours including review, with extra time available for observed failures.

## Selection and controls

Use historical 83167 and 2201 for audit replication and development only.
Use 9859000 and 9859001 for extra development as needed.
Reserve 9859100 and 9859101 with the reference and reversed home direction until the chosen code is frozen.
The Team 9 block starts at 9859000.
The common holdout ledger, other worktree names, planning directory, study references and active processes showed no competing reservation.
A matching decimal substring in motion data is not a seed.
No code may condition an outcome on the seed.
Use the first teammate contact after a pass strike with no intervening opposing contact or restart.
Identify closing pressure by the distance to the same opponent at reception and half a second earlier.
Prefer a receiver with a supporting run and an opponent closing within 3 m.
If none exists, report the gap and test what is present without claiming pressure.
No contact on a request, a baseline compared with itself and a mismatched opening are negative controls.
The observer may read recorded outcomes and private data but may never feed a decision.

## Paired measurements

Compare the same player and clock against the actual match generator at 20 Hz, including the event stream and exact event time.
Report ticks without an exact request, action or contact mismatches and player visibility during support.
Count physical contact only on touch or strike, aligned to decisionTick.
Derive zero-based step and fractional time from recorded seconds inside that decision, disclosing exact boundary ambiguity.
Measure actual displacement and speed over an identified interval.
Report subsequent decisions separately from physical outcomes.
For the comparison path, prefer a common player and clock over realigning to different successes.
Keep a change if it reduces an observed omission or adds a tested capability with no incorrect claims or event divergence.
Reject candidates that alter the match or invent an outcome.
Record failures and tradeoffs, including extra memory or load time.
Repeat one independent sample for determinism.

## Browser checks

Exercise selectors for passage and player, first and last ticks, scrub, step, pause, play, normal and quarter speed, direct contact, previous and next decisions and comparison.
Check visibility and actual projection of the focus and ball, one rendered match ball, real skinned rigs, and agreement with the selected request and event.
Check a narrow screen, a reverse seek, a clip without a contact and a mismatched comparison.
Save compact local screenshots, exact steps and the patch.
Use the real installed browser, local dependencies and a temporary free port.

## Attempt 1

Wrap the stock first 400 frames in a player-specific passage with landmarks and an inspector.
Use the existing archive, Touchline camera and result ticks.
Measure recovered links to the incoming pass, contact and next archived action for all four pressured receptions and projected full-body visibility from support until reception.
Check if sparse decisions or a cut to a result frame leaves a material gap.
Report the inspector's age rather than silently assigning a trace to a different tick.

## Attempt 2

Change only the camera subject in the replay presentation.
Use the existing Touchline filter with the recorded selected player as its framing target.
Keep the actual match ball on the unmodified timeline and retain an explicit ball camera.
Measure paired 800 x 500 framing for the same 230 run ticks, the home-2 failure, and the four reception contacts.
Accept if the number of fully framed players increases without losing the reception ball.

## Attempt 3

Change the lab recording granularity, preserving the engine, eligibility rule and camera mechanism.
Record each actual 20 Hz request directly from the single match prefix.
Align a contact jump to the exact fractional timestamp using decisionTick for the active request.
Test all 17600 decision slots, 399 transitions, 91 events and 68 physical touches against the match source.
Check explicit absence at 83167 tick 221 and simultaneous events or exact interval boundaries.
Do not call interpolated poses physical substeps.
Measure the cost of denser data.

## Attempt 4

Add the comparison path as the only new capability.
Save a compact local JSON reference for one player on the whole prefix.
Compare a reference against the same recording, a new run with a real player profile changed before kickoff, and incompatible seeds, players, clocks and orientation.
Use legitimate player input variation as a plumbing test only, never an improvement.
Require exact round-trip on every stored player tick, detection of actual differences, rejection of unpaired files, and no write to either replay.
Never rematch by finding a new successful reception.
Measure reference size as well as first divergence and changes versus unchanged ticks.

## Attempt 5

Connect the tested trace comparison to the replay and verify its whole path in a software browser.
Use explicit Playwright interaction on the 83167 baseline.
Check the captured identity file, a changed input from an independent Node run, an incompatible file, forward and reverse controls, contact and private trace text.
Measure player, ball, 1x and 0.25x clock behavior, page overflow and first-view clarity at 1280 x 800 and 390 x 844.
Preserve failures for follow-up.

## Attempt 6

Change only framing for a pressured passage.
Select a view across the actual line joining receiver and nearest opponent at the contact request.
Use one angle for the whole passage, keeping the existing camera smoothing, world scale, rig and interpolation.
Compare full-body and ball visibility and the horizontal distance in pixels between the recorded bodies at the touch against the existing player camera.
Measure at desktop and phone sizes on all four development clips and repeat the focused browser test.
Require the worst separation to increase and both bodies and ball to remain in view on every contact.

## Attempt 7

Unify the clip navigation and context in one responsive inspection layout.
Keep the same match and camera subjects.
Show the receiver and ball in an optional small pitch overview while they are far apart, distinguishing the private sighting from the spectator's view.
Start a new passage at its characteristic contact, but play the entire run on the first Play.
Verify that scrub and step override this behavior.
Label the next request and next physical event separately.
Repeat the desktop and phone browser checks plus reachability on the default fixture.
Require fully visible desktop actions, readable phone selectors, projection and exact seek assertions to hold.

## Additional falsification planned after attempt 7

The shared handout now explicitly asks for a failed reception that a reviewer can step through.
Use the two historical prefixes first, then only the two extra development prefixes if necessary.
Check each physical pass until the first other contact or interruption.
A teammate requesting receive during flight and closest to the opponent's first contact is an attempted receiver, not necessarily the passer's intended target.
Require the teammate to be within 3 m of that contact and to have made no touch first.
If no such event exists, inspect actual immediate losses after a touch separately.
Keep failed cases in the list and verify the actual actor, both requests, the real ball path and the next change.
Do not alter gameplay to create a miss.

### Failed reception selection rule

Across 83167, 2201, 9859000 and 9859001 the only immediate opponent touch after a pass was a block 8.0 ms after the strike on 83167.
No teammate had a later receiving request in that interval.
Do not present it as a runner's miss.
Use instead a first touch on a teammate pass, followed by an opponent's physical touch before any team control or new deliberate strike, with that opponent's side subsequently recording control before the next opposing contact.
Use event order until interruption and extend that clip through the control.
Test for the negative case of a later turnover after control.

## Attempt 9

The lost reception changed the line of the contest between first touch and recovery.
Use a single fixed camera orientation for the whole passage.
Account for both lines with more weight on the closer spacing, only for a contest that ends with the same opponent in control.
Retain the existing camera for the other clips.
Compare projected player separation and ball clearance at first touch, opponent strike and subsequent control before and after.
Require improved end separation without loss of any of the six geometric checks at the three instants in desktop and phone views.
Verify in Chrome and check recorded ball coordinates at normal speed and slow speed.

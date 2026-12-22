# Project 12. Moving first touches

This is a local controller experiment on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The working branch is t3/football-12-receive-and-move-under.
The receiver owns only the optional request path in src/small-match/player.ts.
The source checks covered the existing sensor, receiveFacing, receptionTime, settle, intercept, approach, moving-touch follow, engine, motor, contact solver, receiver-scanning studies and early release trial harness.
The older receiving studies' quick-control results do not measure the next played action.
No study, opponent, rule, motor, perception, training data or ball update will be changed.

## Before measuring

Can a runner who tries to receive a real teammate's pass play a second, intentional ball while a challenger closes?
The baseline is the original makeBrain with timedRoutes on for the controlled starts and the original match defaults for autonomous transfer.
Inspect a baseline loss to choose the first mechanism.
Vary only the receiver's request rule within each matched pair.
Compare a first attempt and at least three additional feedback-driven changes or harder tests.
Log each before moving to the next.
A single lucky finish, an intended kick, a control label or multiple passive impulses cannot establish success.

Use the ordinary small-match simulation for both arms, with a six-player legal kickoff in the controlled test.
A teammate can request a seeded ground pass into a lane at the kickoff.
Only a physical strike can start a delivery.
The runner and opponents make their own choices, including pursuit priority, receive, pressure and subsequent kicks.
No game policy is told who should touch the pass.
Score the first different player's physical touch and count even missed or contested attempts.
Pair the same ball launch, player positions, initial velocity, sight history and motor state.
Vary arrival from either flank, reverse teams and direction, move the same marker out of contention or bring them in, and include a teammate passing hard beyond the run.
Log failed passes and shots, markers, too-far deliveries, competition and whistles separately.
After freezing, try the unchanged ordinary 3v3 opening and real 11v11 prefixes with one side using the candidate.
For these natural games use the actual first teammate to touch, not a shirt selected by the scorer.
Compare matched first deliveries, keep unmatched/no-pass starts, and treat broader divergent play as descriptive only.

## Scoring and decision

The primary unit is a launched or attempted opening, including misses.
Count a physical touch with a live zero-swing receive request and body speed at least 1 m/s, reached within 2.0 s of the pass.
Require the same player to make a powered pass, carry or shot, speed at least 1 m/s, under a subsequent active aimed request within 1.25 s of that first contact.
Any intervening other touch (including simultaneous contact) or whistle defeats the chain.
Record who, when, requested action, actual contacts, repeated contacts, outgoing ball speed, body speed and gap, gap and speed about 200 ms later, time to action, pressure and competing touch.
Keep all first touches, all deliberate seconds regardless of first-touch speed, gained and lost successes, side and approach results.
Check physical movement also over a common time interval, with no credit for stopping everyone.
Verify a counterfactual private observation and an inert hidden-velocity change in the same world, plus exact repeatability.
Times use 20 Hz decisions and 120 Hz substeps.
Report clock boundary ambiguities when a precise fraction is unavailable.

Choose a candidate on development evidence by most net moving chains under pressure, then fewer losses, then smaller change.
Prefer those with no net loss unopposed and no fall in total deliberate second actions or first contacts over the playable panels.
If none qualify, freeze the most informative attempt as a rejected trial only.
Advance for integration review only with a positive held-out gain under pressure overall and nonnegative change for both teams and both run angles, no net unopposed loss, no loss of deliberate seconds or physical receipts across playable panels, and at least 95% of baseline mean runner travel over the same opening time.
Require zero manufactured long-pass successes, unchanged launches, clean private-input and replay checks, and no net decline in moving chains on either autonomous transfer panel.
Also report paired variation across unique seeds, repeated geometric mirrors are not independent.
A small or sparse transfer test cannot establish a match benefit.
This is a local research gate, never a shipping instruction.

## Budget and seeds

Start 05:27:33 UTC on 2026-12-22.
Stop before 06:42:33 UTC and 1500 CPU seconds, including tests.
Use the shared limiter and one CPU thread for all simulations.
Target under 900 CPU seconds with margin for verification.
The local registry, coordination branch and numbered assignment show no overlap with 9862000-9862999.
Do not use project acceptance seeds.
Use 9862000-9862099 for the controlled development runs, 9862100-9862199 for transfer development, 9862200-9862299 for harder development tests and private-input checks.
Reserve 9862400-9862599 for independent controlled validation, 9862600-9862699 for ordinary 3v3, and 9862700-9862799 for 11v11.
Freeze exact counts and controller before any of these validation runs.
Leave all other starts unused.

## Development observations before any controller edit

A smoke test on 9862000-9862031 at home, both run angles, revealed seven consecutive holds after a passive receive on 9862003, angle -1.
The opponent got there before a second action.
The same check showed that an experimental marker 0.4 m from halfway at 4.5 m/s could encroach before kickoff, delaying release.
Keep that smoke result out of the selection counts.
For the early-pressure stress panel start that runner at 1.9 m and remove their lateral offset toward the far touchline.
There is also a distant marker panel and a truly unopposed 3v0 control since distant markers can still be seen.
Use 32 seeds from 9862000, both sides and both angles for development, with close, distant, no defenders and a hard overlead past a closing marker.
The seeded course and swing are requests by the taker using the existing drill pass helper, same for both arms.
The roster, sprint and relation to the incoming lane rotate with the team.
Runner travel uses the first 1.2 s across every opening.
Report a stricter second-action check separately for weak or glancing strikes.
Use full seeded starts from the first tick in every arm.

## Fixture correction before round 1 results

A literal three against zero cannot take the next restart after the ball goes out.
The engine correctly expects a player on each team and the aborted command wrote no comparisons.
Keep three autonomous opponents in the opposite corner in the unopposed panel (alone), and verify the actual gap and competing touches.
Do not change the engine or discard any failures.
The distant panel (free) only withdraws the nearest specific marker.

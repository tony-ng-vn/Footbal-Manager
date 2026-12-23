# When can the receiver safely request another action?

This is a stationary 27-motor MuJoCo experiment on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Start 11:25:36 UTC on 2026-12-22.
Finish before 13:00:36 UTC, within 95 minutes, 195 CPU seconds and 40 seconds per serial batch including shared admission.
Use the existing interpreter, shared single slot, no installs, rendering, training, trunk change or gameplay edits.
Register before inspecting any new physical outcome.
The independently recounted prior 32 starts had three single-lane supported actions, zero after settled reception and nine or ten added falls.
The previous inputs are spent.

## One intervention

Change only permission to start the existing Steer swing after a felt touch.
Retain the exact EarlyBrace, Steer, 500 Hz physics and five-second evaluator from the [previous protocol](../next-touch/PROTOCOL.md).
Keep the mass, actuator bounds, grip, impulse calculation and contact mechanics unchanged.
Never, always at first eligibility, and wait one 50 ms tick unconditionally are controls.
First eligibility requires a felt single boot and at least 40 ms free on the 20 Hz clock, within 250 ms of the first pressure.
Limit candidates to that first decision or one exact tick later if still eligible.
After a final refusal the action expires.
Record all decisions, expirations, missing pressure and misses.
Delay means hold off before starting the same movement.
There is no separate settling motion.
Abstention can leave the ball free, permit a real settle, or lead to a repeat, miss or fall.
Report those separately.
No decision can consume the world, pass, future, seed, true ball state, lane score, push label, turf parameter or eventual landing.
Use only previous pressure, the player's own pose and velocity, and its measured sole loads.
No early preparation can spoil the first contact here.
The shoulder can still spoil it.

The frozen initial candidate requires at least 35 percent body weight now and on average over the last 40 ms on the opposite sole, recent chest tilt within eight degrees and the extrapolated center of mass inside that support foot.
A decision refusal is final in this arm.
Archive this first candidate unchanged before measuring it.
Use four measured feedback cycles excluding controls.
Change one cause or make one harder falsification per cycle.
Retain failed attempts.
No broad search, trained classifier or changes to kick, balance or acceptance.
If useful, run shadow permission checks on identical passive histories.
Share an identical physical trajectory only when the live first command, start time and target are identical, or when there is no command.
A rollout that actually requests the motion must decide live from its own sensed states.
Check shared trajectories with independent direct executions.

## Inputs

The preflight checked prior reservations in the common registry, experimental records, the shared exchange and phase1 directories across the registered worktrees.
No overlap was found.
Reserve these ranges locally for Team 1.
Each independent opening has one initial body, delivery, grip and pressure.
A sign reflection, second lane and reversal of shoulder impulse and side on the very same pass never increase the number of independent starts.
A reversal also reverses the counterpush if present.
All lane and control comparisons retain the same starts and denominators.

- Use 9851600-9851607 for development, with both signs of each shove.
Use 9851610-9851614 for a quiet straight delivery and reflection, slower pass, angled miss challenge and a one-metre wide miss, plus the previous fixed straight and known swinging miss as calibration if needed.
Keep all quiet tests separate.
- Use 9851700-9851707 for validation with held-out grip 0.55.
Freeze the chosen rule, controls, scoring, starts and selection before opening validation.
Use 9851800-9851831 for a diagnostic final panel if validation fails.
Use both primary and contrary requests on every case.
Use four fixed final reversals at indices 0, 2, 4, 6 and four reflections at 1, 11, 21, 31 to challenge transfer.
Do not tune on any of these.
- Include mild lateral shoves below 12 N s, ordinary 12 to under 28 N s and near-limit shoves of at least 28 N s.
Vary timing, direction relative to the receiving foot, forward component, delivery speed, angle, foot and surface.
Include late counterpressure on the last eight final starts.
All use the original motor power.
Report quiet, normal and near-limit outcomes separately.

## Score and decision

Use the original evaluator unchanged, including the 60 ms contact limit, actual separation of 40 ms and 5 mm, second contact within 500 ms and no third contact within 100 ms of release.
Keep work, motor, boot, impulse, excess momentum and departure minima exactly as before.
Use both lanes at +/-18 degrees, reflected with the world.
Active impulse, extra impulse and outgoing velocity must each be within 12 degrees.
Show 6, 9, 15 and 18 degree half-widths only as exploratory sensitivity.
Measure actual pre-impact opposite load of at least 35 percent body weight, full recovery with 500 ms terminal stability, no fall and under 50 mm of cumulative travel on each loaded sole through five seconds from pressure.
Keep early 500 ms travel and both individual soles.
Report hidden late slides, added and saved falls, gains and losses of stable low-slip recoveries, true settled receptions and supported returns.
Separate 200 ms settled receipts before another touch from a rebound or a moving redirect.
Record actual foot lift, displacement, landing and subsequent landing through the five-second interval separately from sliding.
Check the timing of travel and falls relative to those landings.
The physical thresholds are experiment definitions.

Rank conditional arms on development.
Prefer a quiet straight two-way demonstration and requests on at least two distinct pushed openings including at least one ordinary or near-limit push.
Among qualifying candidates minimize added falls, then maximize two-way supported starts, supported actions, retained stable plants and powered actions, then minimize median paired full slip.
If none qualifies retain the most informative nonempty challenger for diagnosis only.
Compare with the frozen initial arm even when it does nothing.
Require a quiet two-way pass, a pushed two-way success and supported activity on at least one non-mild push, no added falls, no increase in median paired full travel, more 500 ms lane gains than losses per direction, no net loss of supported actions against always, valid controls and below 1 ms p95 controller time per 50 ms in both held-out groups for advancement.
Report whether any new supported action was actually created, separately from avoided failures.
Treat a drop in attempted actions alone as insufficient.
Measure serial 22-player cost separately.

## Source decisions

[Hof, Gazendam and Sinke](https://pubmed.ncbi.nlm.nih.gov/15519333/) motivated projected center of mass using position plus velocity times the pendulum time constant.
Use estimated COM height above ground in this local approximation.
[Pratt and colleagues](https://www.researchgate.net/profile/Jerry-Pratt-2/publication/224060461_Capture_Point_A_Step_toward_Humanoid_Push_Recovery/links/601893f492851c2d4d0d9ebe/Capture-Point-A-Step-toward-Humanoid-Push-Recovery.pdf#page=2) distinguish support from a recovery that needs another step.
[Bit-Bots report, pages 7 and 10](https://bit-bots.de/wp-content/uploads/2021/10/Praktikumsbericht.pdf#page=10) discusses foot pressure and a balancing objective displacing the kicking foot.
The [optional stabilizer](https://github.com/bit-bots/bitbots_motion/blob/master/bitbots_dynamic_kick/src/stabilizer.cpp#L39-L60) reads opposite foot center of pressure for a trunk correction.
The [kick engine](https://github.com/bit-bots/bitbots_motion/blob/master/bitbots_dynamic_kick/src/kick_engine.cpp) separates weight shift, strike, return and lowering.
I use the timing distinction and opposite support measurement.
I do not change trunk targets, infer actual center of pressure from total normal load or claim this implements their robot controllers.

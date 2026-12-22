# Can the same runner get to a second ball?

This is a two-second, single-runner physical feasibility study on fa0d8af plus timing.patch alone.
Start 2026-12-22 09:50:28 UTC, stop by 11:20:28 UTC, 145 CPU seconds.
Each local payload runs under agent-process with a 35 s TTL including waiting, then the one shared slot and a 31 s payload timeout.
Charge at least the larger of CPU or elapsed, plus a reserve.
Plan 12 s prerequisites, 52 development, 40 frozen trials, 30 checks, leaving overhead.
No browser, graphics, installations, subagents, remote writes or gameplay changes.

## Fixed before measuring

Can a runner who only knows recent delayed ball positions choose a better time to start the existing swing when the delivery comes across or follows?
First measure the physical opportunity without adding a controller.
Do not select deliveries by realized feet, success or contact.
Use the archived reference trajectory, stride, fixed request at 200 ms and unchanged original timing policy.
A fair additional clock requests at the first legal plant at or after 200 ms through 650 ms, using the exact same canStart as the sighted alternative.
All policies have the same 650 ms deadline, one request or decline, 20 Hz observations and six 120 Hz motor intervals.
Keep the old policy even when it declines.
Run an independent physical path once for each condition and arm before any measurement.
A separate deterministic reproduction may rerun that path without changing it.
Collect the matched passive path with each case.
There is no second kick request, new body, opponent, steering after launch, velocity truth or response to a score.

Choose a fixed pitch mark (2.14,0.23) m in the running drill, independent of the achieved runner.
Use a dry unopposed rolling ball alone to set its origin the distance of 0.75 s of travel back from the mark.
Rotate the route around that mark while keeping speed fixed, then change speed on the same line.
Separately hold the actual origin fixed and change speed, angle or one velocity component only, allowing the pass to arrive early or miss.
Direction in degrees is relative to +X, with 180 head-on, 90 from the requested side and 0 following.
For the other leg mirror the complete scenario.
Vary perpendicular lane and phase independently.
Include stationary controls on the same ball, both near the receiving zone and away, specifying any rigid coordinate offsets before running.
Keep all late and early misses.
The synthetic pace and ball speeds are probes.
No exact Metrica speed, orientation, kick or outcome enters the simulation.
For the independent geometry illustration use the first game 1 ordinary open pass starting after 0.4 s with a tracked ball, derive only direction from a short initial displacement, choose a non-passer from release positions without an end point or named target and orient the runner by prior displacement.
Use fixed lab speeds, unaltered relative release geometry and no search for a hit.
Keep separate from the paired denominators.

## Outcomes and gates

For each side report first physical contact, earliest untrusted time, intended active toe versus ordinary stride or other landmark, and supported forward transfer.
Compare on the same attempts, retaining draws that lose as well as gain.
For the narrow original striking question retain the full timing transfer and rig requirements, including the unchanged short and long material tests.
For a common useful forward touch on any arm, require a closing supported first impulse with surface error under 2 mm, a forward exit of at least 3 m/s and larger than absolute lateral speed, at least 0.5 m of achieved root progress in the next 0.5 s, positive running speed and no repeat for 100 ms or credibility fault through that half second.
Also report the actual displacement of the ball and separation from the player, since even a strong forward pass can run away.
A directional touch alone cannot earn control.

To credit an actual second opportunity require a new physical contact with more than 100 ms of separation, a clear interval away from all boots, through-step opposite support on both touches, an advancing runner over the same full 0.5 s after first contact and no bad entry, body bound, short repeat or missing observation time through the later of that half second and 100 ms after contact two.
Require the same geometry at the second impulse and count a short repeat after it against credit.
This is the ability to meet a ball again on this achieved path, never a claim of a deliberate second pass.
Report later raw impulse and supported credit separately, the closest measured boot gap after the first 100 ms, unsupported, limb-censored, short-window, residual and early-repeat counts, and retained clean escapes and misses.
Give signed skin gap on the uncorrected posed boot, opposing material travel across impact and across 58.3 ms, plus longer plant drift where available.
These are kinematic checks only.
Use the inherited one-event-per-step response without modification.
Inspect split residuals and unmodeled limb envelopes independently, withholding credit from the earliest warning.
No cooldown or correction of results.

## Feedback and independent check

After the original baseline, run at least four meaningful rounds with preceding results determining the next test.
Development uses named starts and 9883000-9883299.
Test delayed or missing evidence early, and remove or delay later evidence after a commitment on the very same pass.
Try a two-position closest-approach alternative only if there are supported changes of contact and a directional blind spot in the baseline.
Select on development by supported forward redirections on both mirrors, breaking ties by fewer unproductive launches.
Label any policy chosen purely as a falsification separately.
A sighted policy is interesting for the next lab only if it improves supported forward pairs over the patient clock, original and passive on fresh crossings, loses no credited continuations, has no launches on never-seen or single-position controls, and improves over the patient clock on the held-out geometry too.
Do not claim a better receipt without added credible second opportunities.
Check support loss, losses and common-clean comparisons explicitly.
A null result stays a null result.
Freeze code, inputs and thresholds after development and before opening validation seeds 9883400-9883415 (crossing), 9883500-9883531 (fresh crossings), 9883600-9883631 (pure following), 9883700-9883731 (new 60 degree approach) and 9883800-9883815 (head-on).
Use the repository RNG per seed.
Mirrors, sensor variants and multiple arms of a draw are dependent.
Retain the unused reserve.
No global seed registration write.
Every inspected range becomes development evidence for future work.

## Sources and design consequences

Read the arrival plan and tracking caveats, feet follow-through and timing archives, encounter faults, sole and mixed-sighting notes and the latest SOURCES.md here.
The project contact receiving and recovery reports separate proximity, a real later action and a burst.
I checked [FIFA's directional control session](https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/directing-the-ball-with-the-first-touch.php) and [B-Human's intercept generator](https://docs.b-human.de/coderelease2026/motion/motion-walkgenerators/#interceptballgenerator) directly.
The first motivates measuring a subsequent action, the second makes lateral range a separate question from timing.
Use no imported robot limits, player targets or external code.
The supplied sight-loss notes motivate removing a position on either side of commitment.
The existing fixed trajectory rules out stepping sideways here.

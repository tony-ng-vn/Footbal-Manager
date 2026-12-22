# When a path first stops being credible

## A held-out two-player failure

The strongest small reproduction is [one interval of 9868816 Right active](solver-witness.json).
Use [nine matched recordings](replay/residual-9868816.jsonl.gz), their [index](replay/residual-9868816-index.json) and [pose references](replay/residual-9868816-poses.json) for the lead-in and the raw aftermath.
The one-step file includes both real root and boot poses, one ball, the applied impulse, the original split, the invalid boundary and the next diagnostic impulse.
The [independent reader](solver-witness.py) bisects the recorded relative path without replaying the solver.
Its [results](solver-witness.txt) agree with the original chord for all six failed conditions.
The six are mirrors and ablations of one physical draw.

B starts a left-foot swing at 0.15 s, and A starts a right-foot swing at 0.20 s.
Both receive the original camera stream with 100 ms transport lag in their respective frames.
B alone touches at 0.717415212465465 s.
A alone and A with a passive B touch at 0.717448019926237 s.
The first event in the active pair equals B's isolated event.
Both complete pose streams still equal their respective isolated streams.
The minimum root separation is 0.757986 m and no limb, root or opposing boot limit intervenes.
This creates a real two-foot opportunity under the specified geometry.

| Event | Step | Fraction | Time in seconds | What is known |
| --- | --- | --- | --- | --- |
| First toe impulse | 86 | 0.089825496 | 0.717415212 | B strikes. A's toe is still 0.271130 mm clear. |
| First missed entry | 86 | 0.095936599 | 0.717466138 | A's moving toe meets the outgoing path. Stop substantive claims here. |
| First 2 mm depth | 86 | 0.141575472 | 0.717846462 | The unresolved overlap is already more than a simple round-off issue. |
| Next recorded impulse | 87 | 0 | 0.725000000 | A's toe is 29.279808 mm inside. This impulse is diagnostic only. |

The original full-step chord selects a unique first crossing.
The next inward crossing is about 50.926 microseconds after the first impact.
This is a model-specific interval, far shorter than a 20 Hz decision or a 120 Hz step.
The finer observation, querying the unmodified integrator from the actual outgoing state, estimates 0.717466226 s.
The roughly 0.088 microsecond difference is a sensitivity check.
Use the earlier time as the cutoff.
The physical accuracy of those decimals is limited by the model.
With one applied contact for the entire step, the existing response advances the rest of the interval without looking again.
By the next step the normal and usable contact point can already have changed.
There is no supported second impulse to replay.
Neither player receives clearance or transfer credit on this invalid path.
The incident movement is visible, but there is no complete support sample through it before the cutoff.

The fixed control requests the very same A launch and reproduces the same path.
Turning B to the outward angle about its initial root reverses who gets there first.
A then contacts at 0.717448020 s, with B's toe 19.052 mm clear.
B enters at 0.720521352 s and is 25.476 mm inside at 0.725 s.
There is no order-dependent tie breaker.
Both results mirror exactly in event time.
No new solver was installed.
A future shared solver should check the remainder against every occupied or newly arriving surface and define the unsupported simultaneous case before a winner can be inferred.

## Failure census

[All 256 frozen non-completions](failures.csv) give the first reason, surface, k, step fraction and absolute time.
The prefix excludes the boundary event itself.
The raw sequence and minimum gap are diagnostic values over the stored path.
Separate columns show the first chord problem, refined or earlier marker cutoff, first 2 mm depth, potential non-boot contact and body limit even where they follow a different first fault.
For 168 conditions a missed residual entry was the earliest problem.
Of these, 162 return to the same marker and six enter the opposing toe as above.
The [surface breakdown](residuals.csv) separates timing, surface type and whether the next step begins with a fraction-zero contact.
Of the 162 returns, 156 begin at the first impulse and 107 never cross the full-chord 2 mm depth.
The single-hit limit can fail without a conspicuously deep next contact.
The other first warnings are 74 ball and limb bounds and 14 opposing limb envelope stops.
Bounds are deliberately conservative.
They mark uncertainty and can exclude a real near miss.
A non-boot risk cannot turn into an artificial intervention.
Of 82 total ball and limb risks, 65 exclude otherwise complete paths.
The remaining risks either precede or follow a separate problem.

A body stop has a bracketing frame for interpolation only.
For other faults the stock stepping is retained to diagnose the raw consequences.
The earliest warning still invalidates the whole outcome.
See [the measurement tables](MEASUREMENTS.md) for both all-path and common-clean results.
There is no deletion, fixing of poses, restitution change or additional impulse in the diagnostic.

## The below-threshold control

[Round 16](round16-compare.txt) varies B's start in 63 locations on each side of 9868102.
It holds A's launch, timing and follow-through fixed.
The 126 sensitivity rows are variations of a single development draw.
There are 107 complete stride encounters, 19 invalid and no body limits.
Seventy jointly complete comparisons change B's actual touch relative to its identical isolated stride.
Seven A-first contacts have B enter on the residual.
Across both orders there are ten opponent entries and nine returns to the same marker.
Two of the seven B entries lead to a next-step contact inside 2 mm.
The closest valid exchange found in this set occurs 2.306391 ms apart across distinct steps, with the B-only stride missing by 4.501 mm.

| B offset, Left mirror | First event | First unreliable time | Next raw event | Observation |
| --- | --- | --- | --- | --- |
| i = -4, j = -6 | 0.731221504 s | 0.732981205 s | 0.733333333 s | 1.156119 mm inside and the whole trajectory never exceeds 2 mm. |
| i = 0, j = -5 | 0.731221504 s | 0.733260103 s | 0.733333333 s | 0.411868 mm inside, with a deeper failure later. |

In the second example the full chord detects entry at 0.733260136 s.
The refinement detects it about 33 nanoseconds earlier.
Both observations are kept.
A synthetic occupied-surface test separately puts the other marker just 0.100 mm inside at the split.
It is rejected immediately.
A constructed exact tie, including a tie between landmarks of one player, applies no impulse.
Reversing the roster leaves that decision unchanged.

## Published challenge and rejected lanes

The [timing replay](parity-final.txt) matches the prior 42 saved recordings and 66 impulses.
There are 32 later impulses and 26 of them have over 2 mm of absolute error.
The worst reported impulse has 72.859769 mm of overlap at 0.808333 s on 9867857 Left.
The [continuous chord audit](historical.json) detects a deeper point between samples.
Exactly four of those 42 archived recordings fail the continuous marker test.
They are the following two cases on both sides.

| Path | Raw impulses | First missed entry | First 2 mm depth | Worst overlap |
| --- | --- | --- | --- | --- |
| near fixed, either leg | 2 each | 82 + 0.212313687 at 0.685102614 s | 0.685526082 s | 26.662302 mm |
| 9867857 Right chosen | 14 | 86 + 0.817058035 at 0.723475484 s | 0.724585390 s | 71.459466 mm at 96 + 0.356942 |
| 9867857 Left chosen | 16 | 86 + 0.887658775 at 0.724063823 s | 0.725697591 s | 72.985736 mm at 97 + 0.196522 |

The chosen 9867857 runner declines the kick.
Its real stride makes repeated contacts.
A distant second runner reproduces the path exactly.
The nearby unguarded numerical stress test also produces a late B touch on the right after fourteen contaminated A contacts.
That is not a valid exchange.

The initial close parallel drill produced six A-first and six B-first paths plus two ties under root and opposing boot checks alone.
Later, actual triangles of the inside arms intersected in both mirrors at the sampled frame 73 in the 0.04 m lead, 0.68 m separation, 0.015 radian case.
The [mesh witness](mesh-witness.txt) and [conservative screen](round11.txt) supersede the earlier apparent 3.77 ms exchanges.
The screen stops that example at 0.206693938 s.
This is a bound, so it can precede the first sampled skin intersection.
The tighter initial 32 active development paths all censor with the articulated screen.
The accepted geometry instead staggers the runners, or uses opposing lanes with a lateral separation.
The separate [corrections](CORRECTIONS.md) explain earlier results that must stay out of any conclusion.

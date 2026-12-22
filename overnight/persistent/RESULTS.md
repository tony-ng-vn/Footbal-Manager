# Measurements on the frozen contact experiment

**Hold for further work.**
The test material reduces ideal collapse and keeps closed supports loaded through ordinary pinches.
It fails independently on ankle feasibility and on some interval-dependent new contacts.
Uncut and subdivided cases, guard prefixes and failed trials are retained.

## Compared inputs and accounting

The reviewed base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
[Preflight]($PHASE1/persistent/preflight.txt) and [setup]($PHASE1/persistent/setup.txt) checked the reserved 9873000-9873999 range against 10 prior intervals, project files and overnight reservations.
The two apparent motion data hits were fractional coordinates inside decimal numbers.
The materials, runtime, tests, input generators and external witness bytes were hashed in [FREEZE.json]($PHASE1/persistent/FREEZE.json) at 08:31:11 UTC.
No solver source changed after that point.
The [protocol]($PHASE1/persistent/PROTOCOL.md) predates the trials.
The [trial ledger]($PHASE1/persistent/feedback.json) covers baseline, revisions, fresh checks and subsequent diagnoses.
No held-out results were used to adjust the candidate.

The [four replay checks]($PHASE1/persistent/baselines.jsonl) matched the saved output hashes of 576 steps and the hashes or exact guard exceptions of 480 initial pressure inputs.
The arms below isolate the previous solver from its caller.
Open support counts the number of inputs with a non-trigger load over a gap larger than 1 nm.
The ground and oblique prior rows use the existing saved comparisons.
All pressure inputs use the original hashes.

| Arm | Airborne guard / 120 | Airborne open / 120 | Ground open / 120 | Oblique open / 128 | Loads at exact 1176 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reviewed base | 0 | 82 | 108 | 128 | 3 |
| Prior solver only | 0 | 82 | 108 | 128 | 3 |
| Prior touching caller only | 41 | 0 | 0 | 0 | 2 |
| Prior solver and touching caller | 41 | 0 | 0 | 0 | 2 |
| This full candidate | 0 | 0 | 0 | 0 | 2 |

The 41 guard failures comprise 17 of 60 two-boot starts and 24 of 60 with a third boot.
The old band delivered 95 open support components in 82 inputs and another 21 early sweep components.
The strict precursor still had 116 early sweep components including failed prefixes.
The integrated sweep and support test are separate changes.
The previous strict caller cannot serve as the correct answer for all impact times.

## What a reported load means

One group is a single physical collision time, including any loaded simultaneous participants.
The solver's numerical passes never enter that count.
A continuous reaction affects the trajectory and recoil only.
The caller still reports positive discrete reactions by player, including participants of one shared collision, with the largest impulse credited last.
Related contacts are not independent actions or decisions.
No events were deleted or consolidated after the fact.

For the 120 airborne pinches, 826 groups yielded 926 player loads.
There were 120 initial closures, 168 further first arrivals, 538 returning triggers and 100 joint reactions.
Relative to the base, 72 inputs had more player loads, 8 fewer, 2 a different grouping with equal count and 38 the same actor groups.
Against the 79 completing prior strict inputs, 7 had more loads, 22 fewer and 50 the same actor groups.
The other 41 lack a prior endpoint.
The change in the physical path after the first different impulse prevents matching later contacts by sequence number alone.

Each row of [the candidate ledger]($PHASE1/persistent/evidence-verified.csv.gz) gives the input hash, time, group, player, reason, gap, sampled maximum opening, signed approach, counterfactual speed, normal impulse, nominal and achieved separation and credit order.
The [base]($PHASE1/persistent/evidence-reference.csv.gz) and [prior combined]($PHASE1/persistent/evidence-both.csv.gz) ledgers include the pressure, fresh, external and exact 1176 inputs, including all recorded loads before each exception.
Their actor labels for a shared group are sorted for comparison.
The candidate records actual credit order.
[History and counts]($PHASE1/persistent/evidence-verified.json) also contains the previous local times, ids, trigger flags, gaps, incoming speeds, normal impulses and outgoing speeds of all eight changed transcript inputs.
The ledger includes 4,387 candidate player rows on 688 input rows, counting reused evidence explicitly.
The eight conditional replays are not new inputs.

Positive relative speed means opening.
A trigger requires approach or achieved compressing swing.
A reaction requires a touching surface that would otherwise be driven inward.
The counterfactual removes only that participant's impulse while retaining the others, with its free pre-impact foot.
This test establishes necessity under the other measured loads.
It leaves the uniqueness of a full re-solve open.
Every uncut candidate row had a positive impulse, contact within coordinate roundoff and a negative appropriate signed test.
One external row then failed physical separation after recoil.
For each proposed crossing, the independent observer samples 32 times per path segment with projected recoil, retaining the maximum since that player's previous load in that step.
The smallest sampled pressure opening was 2.89e-15 m.
The field `spare` counts crossings below 1e-10 m, including 22 pressure and 5 fresh examples.
These are numerical roots with weak physical evidence for another football touch.

## Equal-time subdivisions

One 1/120 s motor step uses 1, 2, 4, 8, 16 or 32 free-integration intervals.
The hook preserves elapsed time, prior loading, ankle recoil, consumed swing and a single guard across cuts.
At one part it checks the ordinary output and callback hashes.
Each input uses both roster orders and both playing directions, including both transformations together.
The sign transform is a horizontal half-turn.
The per-contact tests separately reorder constraints and reflect motion.
No normalized result hash differed by order or half-turn for a fixed split.
Exceptions also have matching status, though an exception hash alone cannot certify its entire prefix.
The reduced witness checks the prefix too.

| Panel | Inputs | Calls | Maximum groups | Largest dx in m | Largest dv in m/s | Inputs with a different count |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original at 5 mm | 120 | 2880 | 12 | 4.56e-8 | 1.22e-5 | 0 |
| On turf | 120 | 2880 | 11 | 2.65e-6 | 8.01e-4 | 1 |
| Oblique at 5 mm | 128 | 3072 | 11 | 2.41e-8 | 6.40e-6 | 2 |
| Fixed controls and saved inputs | 42 | 1008 | 13 | 6.31e-6 | 5.40e-4 | 0 |
| Irregular development pairs | 200 | 4800 | 24 | 1.22e-5 | 6.88e-5 | 3 |
| Fresh paired challenges | 64 | 1536 | 16 | 1.21e-5 | 6.25e-5 | 2 |
| External diagnosed examples | 6 | 144 | 24 then guard | 1.58e-3 | 0.224 | 1 |

The table compares each split with the one-part output of the same candidate.
Speed columns use velocity-vector differences, positions use Euclidean distance, and failed endpoints are excluded from maxima.
Calls include dependent transformations.
No original, irregular or fresh input lost a first-seen actor or changed exit kind.
Those sets stayed within the declared 0.1 mm and 0.01 m/s cut tolerances.
The largest matched-timeline player time difference was 1.32 microseconds on fresh starts.
The largest spin discrepancy was 0.07035 rad/s on fixed controls.
Spin was measured but had no separate acceptance threshold.
The external witness failed both endpoint thresholds and the guard.
See [checked totals]($PHASE1/persistent/counts2.log) and the individual `final-*-split.json` and `verified-*.json` reports for each cut.
The 24 groups on development third-9873001-0 include 31 player impulses.
There is no safety margin there.

The three core changes are ceiling-moving-5--1, oblique-centred-4-0.03-2 and oblique-centred-8-0.08-2.
A tiny change in the other boot's computed clearance changes a joint reaction into a second closure a few femtoseconds later, or vice versa.
For example, B receives about 1.41516 N s jointly in one run and about 0.38460 then 1.03056 N s in the other, with A about 1.20771 N s.
This does not substantiate a distinct physical onset.
The split-sensitive post cases are 9873012, 9873036, 9873076, 9873716 and 9873724.
See [the paired chronology]($PHASE1/persistent/split-changes.json) and [the sampled trajectories]($PHASE1/persistent/chronology.csv).

In fresh post-9873724-0 two parts add a 2.65484e-6 N s boot trigger exactly at 4.166667 ms, already 1.540 nm inside.
The largest measured opening over the preceding return path was 1.22e-15 m against 2.81e-14 m coordinate tolerance.
Development post-9873036-0 adds a 4.58484e-7 N s trigger at 1.041667 ms in eight parts, also present at 16 and 32 parts.
The eight-part sampled peak remained below 1.16e-14 m.
Increasing 64 to 4096 observer samples per segment preserved the hashes and did not show a resolved opening in either example.
Sampling cannot disprove every possible short flight.
Both are unsupported as extra touches and fail the decision rule.
Of 546 targeted [chronology rows]($PHASE1/persistent/chronology-checks.json), 18 later triggers had at most 1e-13 m sampled clearance, with four below local roundoff.
[Dense checks]($PHASE1/persistent/peaks.json) retain all observer resolutions.
A different development post, 9873068, retained 28.98 nm of private penetration, consistent with the moment approximation reaching an endpoint.

## Physical controls

| Case | Measured outcome and interpretation |
| --- | --- |
| Exact 83167 r9 input at 1176 | Home-10 hits at 2.763773 ms and away-8 at 7.781290 ms, when home-10 is 0.620605 mm clear and stays 0.510798 mm clear at the end. |
| Old gap failure | Home-10 received 0.0810471 N s while opening at 0.116638 m/s across 0.658495 mm. |
| Old timing control | Removing that support left 0.543666 mm clear. |
| Active strike and stationary support | A supplies 6.043984 and touching B supplies 5.156983 N s. |
| Touching B departing at 3.8 m/s | A would make B close at 0.423549 m/s, so the 0.155398 N s reaction brings nominal relative speed to zero. |
| Faster withdrawal, tangent or wide control | B receives no load and the ball matches the solo values of 4.223549 m/s after impact and 4.1766765 m/s at the end. |
| 1 mm blocking gap | With 0.9 ms remaining only A strikes and B touches. |
| Same gap with 6 ms remaining | A also returns passively 1.646112 ms after B, having opened by 0.976319 mm. |
| Independent pursuit | A translating at 4.00814 m/s touches a 4 m/s sliding ball, opens by 0.56813 micrometres, then closes at 0.900577 ms under turf resistance. |
| 0.54 mm blocking gap | A returns 0.886000 ms after B without a second strike. |
| Co-moving boot | Shared deceleration is between 0.80 and 0.84 m/s^2 versus 5.5 to 5.7 with a 1 mm clearance. |
| Free motion | The loose, separated and near-miss controls have no boot events, and the faster separation control never returns. |
| Third foot | C starts 33.333 mm clear and arrives at 6.674057 ms while B carries a simultaneous reaction. |
| Height | The 130 mm start stays untouched and the 95 mm start loads. |
| Frame | A tangent post carries 7.5 N s and arrests normal motion. |
| Whole-ball touchline | At 50 micrometres before the crossing the boot loads at 5.005041 ms, while beyond it there are no touches and the exit is at 5.017630 ms. |
| Narrower race | Both signs pass the 1 micrometre race checks. |
| Transverse pinch | The opposite sliding stop remains +/-0.791896869245 m/s from +/-10 m/s and saturated slip leaves +/-67.81395349 m/s from +/-80 m/s. |
| Ground follow-through | The ordinary dry sliding and rolling cases end at 0.74687028 and 0.83678756 m/s. |

[Named trajectories]($PHASE1/persistent/named.json.gz) retain actual incident states and private gaps.
The exact 1176 input hash is `9d49c2bb5e7b6c3193bb674b5143588bb0c44b64e64083645c1bd750762e05ff`.
It belongs to the archived r9 approach.
It is distinct from the naturally diverged candidate at that step.

## Conservation, physical feasibility and cost

The 410 uncut core starts produced 2,990 boot groups and 3,371 player loads, including 12 swings, 855 first arrivals, 2,129 returns and 375 induced reactions.
Nine isolated frame loads and six simultaneous frame contributions were audited separately.
There were 489 pressure intervals with 441 positive continuous components and no extra credits for these.
Four discrete reactions acted on supports that were initially opening but were driven back into contact by the other participants.
The largest speed without a non-trigger reaction was -0.0002574 m/s.
Per-group energies include the effective feet and ball spin, before replay rounding.
Group work and kinetic change repeat across rows and must be counted once per group.

| Maximum over uncut core | Result |
| --- | ---: |
| Positive event gap | 1.67e-15 m |
| Initial depth | 0.002 m |
| Later trigger depth over 1 nm | None |
| Private endpoint depth | 9.44e-16 m |
| Linear momentum residual | 1.80e-15 kg m/s |
| Angular momentum residual | 2.36e-16 kg m^2/s |
| Work residual | 3.20e-14 J |
| Largest event kinetic change | -1.69e-6 J |
| Coulomb excess | 3.34e-16 N s |
| Nominal closing and grip residual | 9.60e-11 and 5.60e-11 m/s |
| Largest pressure kinetic change | +5.56e-16 J |
| Pressure closing residual | 7.22e-15 m/s |
| Passive closing after translated recoil | 1.13e-7 m/s |

See the [one-part]($PHASE1/persistent/final-audit-1.json) and [32-part]($PHASE1/persistent/final-audit-32.json) extrema and their matching compressed CSVs.
Powered swing speed differs from subsequent boot translation by as much as 2.274 m/s in the core and 5.966 m/s in the fresh panel.
A virtual-foot work audit does not close the external motor work ledger.
The [direct law]($PHASE1/persistent/direct-impact.json), [three stages]($PHASE1/persistent/direct-stage.json) and [angle challenges]($PHASE1/persistent/direct-angle.json) use 9873800-9873899.
All 900 original impact, 2,700 repeated stage and 600 angular checks passed.
These reuse geometry across stages.
The ordinary impacts had maximum work residual 2.14e-13 J, no total kinetic gain, zero normalized order and sign error, and a peak 2152 internal iterations.
A ball may gain energy from the foot.
Internal iterations are never physical contacts.

[Median batch timing]($PHASE1/persistent/cost.log) uses five post-warmup single-thread trials on precloned inputs, without rendering.
The 72-step stock path took 26.07, 23.80 and 33.96 microseconds per step for base, prior combined and candidate.
Original pinches took 39.31, 37.28 and 349.71 microseconds.
The prior combined timing includes 41 failures and cannot be treated as equivalent completed work.
Loose-ball times were 0.217, 0.253 and 0.542 microseconds.
The low-priority local timings cannot predict frame rate.
## Collapse and many finite encounters

[The independent comparison]($PHASE1/persistent/limit.json) uses the same two 2.5 kg feet and 0.43 kg ball in drag-free, spin-free collinear motion.
The prior paired caller's first 24 times were within 3.69 microseconds of the analytic series, with hit 24 at 7.33008 versus 7.33377 ms.
The new approximation begins attenuating at impact three.
The table reports each law at the same 8.333333 ms horizon.
The model time refers to the last discrete group.

| Nominal e | Exact rigid case | Candidate groups and last time | Rigid ball velocity in m/s | Candidate velocity error in m/s |
| --- | --- | --- | ---: | ---: |
| 0.31 | Infinite at 7.366562786 ms | 8 at 6.690148928 ms | -0.475138121547 | +3.65e-9 |
| 0.315 | 56 in step, 106 total | 8 at 6.820384632 ms | -0.475138121548 | +3.82e-8 |
| 1 | 4 in step, 5 total | 4 at 4.886286087 ms | -7.872714364211 | +0.00643 |

At e = 0.31, the candidate ends at -0.475138117894 m/s with momentum -2.57999998016 kg m/s.
A and B supply +11.1878453 and -8.8121547 N s to the ball.
The cumulative momentum shift of 1.98e-8 kg m/s includes the ordinary single-precision releases, unlike the pre-round event balance.
The joint ending is 0.676414 ms early.
With actual match travel there are nine groups and the ball ends at -0.475192745 m/s along the squeeze.
This is a material approximation with a measurable timing bias.
Even at nominal e = 1 its residual state dissipates energy on reloading.

In the original 60 dry inputs, 30 have a rigid limit in this step.
All 30 finish jointly, 0.114 to 1.412 ms before the limit.
Across six subdivisions, the largest axial speed error for those 30 was 6.12e-8 m/s and maximum momentum drift over the entire panel was 3.54e-7 kg m/s.
Mirrored times and speeds agreed.
Four of the 30 inputs with later accumulation also change counts before the horizon.
No deformation allowance trips the guard in all 30 original in-step collapse cases.
Using 6 and 12 ms half-periods gives 6.60384 and 6.73032 ms for the example.
Using 1 and 4 mm deformation caps gives 6.84450 and 6.48373 ms.
These sensitivities leave the best parameters undetermined.
See [the law challenge log]($PHASE1/persistent/ideal.log) and [the nominal traces]($PHASE1/persistent/ideal-default.json).
Use [the separate high-precision calculation]($PHASE1/persistent/limit.py) for comparisons at different e values.
The generic grid in the sensitivity log still carries the original e = 0.31 labels.

## Live continuations and conditional replays

The two 83167 histories independently restore their archived prefixes, including 11 earlier groups on r9.
All arms began at the same validated pre-state and step 1158 input within each history.
From 1158 through 1229 each branch made its own decisions with the live engine.
Two fresh 22-player fixtures ran for 12 s each, 1,440 physics steps per arm from kickoff.
They swap two peripheral and lead profiles, and the second reverses teams and playing direction.
The 32 and 128 observer subdivisions on the verified historical runs produce identical frame and group hashes.
Those are extra reads of the path, separate from the integration splits above.
Saved steps were replayed without instrumentation using the original callback decisions and checked against the ball and spent-swing states.

| Source | Base loads / onsets | Prior combined | Candidate | First different step / sampled frame |
| --- | ---: | ---: | ---: | ---: |
| 83167 stock prefix | 15 / 4 | 32 / 4 | 18 / 4 | 1158 / 194 |
| 83167 r9 prefix | 34 / 5 | 35 / 4 | 35 / 4 | 1159 / 194 |
| 9873900 | 7 / 7 | 7 / 7 | 9 / 9 | 381 / 64 |
| 9873901 | 11 / 11 | 11 / 11 | 12 / 11 | 382 / 64 |

Onsets are the previous observer's episode proxy using 2 mm or vertical clearance and retention after ankle yield.
It samples free travel between observations and cannot certify physical breakaway under continuous pressure.
The two candidate historical peaks are 18 and 28 player loads in a 100 ms window.
Improving a collision guard does not eliminate repeated football events.
There is no claim about match realism or contact prevalence.

Separately replaying the 576 saved inputs with the new solver gives the following totals.
The changed actor sequences are in [the archive comparison]($PHASE1/persistent/archive-compare.json).
The stock-prefix reference and prior solver tapes each go from 15 to 20 player rows.
The prior caller and combined tapes each go from 32 to 18.
On r9 the totals are 34 to 34, 35 to 34, 35 to 35, and 35 to 35 respectively.
At the exact stock 1160 input, away-8 crosses at 2.896804 ms and home-10 at 4.417133 ms, followed by successively smaller flights.
The last home-10 return follows only a 3.47 nm sampled opening.
On the exact r9 1160 input the three times are 6.600494, 7.821843 and 8.288515 ms.
Their physical histories differ.
On the eventful inputs of the two fresh base and prior-combined fixtures, conditional candidate playback did not change the actor grouping.
Different later contacts in the free-running matches follow diverging state and decisions.
The [paired summary]($PHASE1/persistent/live-compare.json) and [live ledger]($PHASE1/persistent/live-contacts.csv) give step, tick, substep, actor, fraction and impulse.

The additional 100 irregular pairs use 9873000-9873099 for development.
After freeze, 32 seeds from 9873700-9873731 yield 64 paired inputs with four pairs per family.
The perturbation family reuses a recorded scene and is not independent match data.
The other partners change withdrawal, a third actor's clearance by 5 cm, a stationary support, a delayed blocker by 11 cm, approach near a post, pursuit or line chronology.
The jitter partner moves one actual boot 5.5 cm away.
All three arms use input digest `31df10024c0bb745a92ce68e54670fce3ba0363725aef3c4a1d069d8a2a433d5`.
Four prior strict inputs tripped the guard, including both partners of 9873705.
The candidate reports 217 loads over 200 groups.
The 4 near-line pairs have 4 prior touches on the in-field side and 4 exits with zero touches beyond the line.
See [the fresh report]($PHASE1/persistent/verified-fresh.json) and [the pair generator]($PHASE1/persistent/pairs.mjs).

## External counterexamples

Only the six actual [witness inputs]($PHASE1/ball/rounded/witnesses.json) were reused after freeze.
No rounded code entered the solver.
They are diagnosed examples with no independent validation credit.
The base output hashes were checked on identical inputs.

| Source step | What the frozen candidate did |
| --- | --- |
| 9871850 at 42 | After away-4 loaded at 1617.049 microseconds, home-8 arrived at 1672.740 with away-4 still 0.134796 mm clear and away-4 reentered 19.947 microseconds later at 1692.688. |
| 9871851 at 43 | After home-8 loaded at 680.149 microseconds, away-4 arrived at 5388.373 with home-8 still 0.016799 mm clear and home-8 reentered 1.900 microseconds later at 5390.273. |
| 9871301 at 47 | Home-8 was already 7.173120 mm inside at the away-4 arrival at 0.440770 ms when the paired response asked for a 0.291597859 m ankle offset at a 0.29 m bound. |

Both small-gap cases wait until actual reentry.
Five of the six external cases keep their load counts across all cuts.
The third row above fails.
It predicts nominal closure of only 6.24e-13 m/s but still closes at 0.200406607 m/s after the ankle clips the recoil.
The normal discrepancy is 0.501016 N s.
Private depth reaches 8.772474 mm and 8.582153 mm remains after the ordinary end-step yield.
The predicted effective kinetic change is -0.160196 J.
Substituting the actual horizontal recoil gives +0.546180 J, exposing unaccounted motor work.
This does not prove energy creation by an isolated system.
With 1.6 mm additional reserve the residual is 2.82e-8 m/s and the guard clears, although counts still differ.
All five failing split comparisons belong to this one external input.

Removing the other 20 players preserves all completed hashes and the actual 24-group failure prefix.
It has 1, 2, 3, 8, 18 and then a guard failure at 32 parts.
The 2-part speed difference is 0.223926 m/s.
[The two-boot reduction]($PHASE1/persistent/reproduce.mjs) removes obliquity, spin and pre-existing overlap.
The closing boot's nominal post speed is +0.062 m/s relative separation, whereas the delivered separation is -0.079374 m/s.
The normal recoil discrepancy is 0.353435 N s.
Effective kinetic change goes from -0.024387 J nominal to +0.021317 J with the delivered horizontal recoil.
The full and spare travel outputs are in [reproduce.log]($PHASE1/persistent/reproduce.log).
[Witness details]($PHASE1/persistent/witnesses.json), [reduction]($PHASE1/persistent/minimal.json) and [the independent moving-stop analysis]($PHASE1/persistent/PHYSICS.md) distinguish a stop already carrying force from a later internal stop and possible genuine ball return.
## A more elementary failure after the freeze

Removing the second boot leaves one airborne hit across all cuts at 0.2 m/s.
Lowering the stationary ball to turf, then reducing the boot speed to 0.05 m/s, produces a real second encounter.
The first rebound opens by 3.212 micrometres.
The second hit is at 2.182313 ms and carries 0.00216004 N s.
The nominal post-impact speed is zero, but the clipped ankle is still closing at 0.000864017 m/s.
A 32-part run reports the two actual impacts plus 22 triggers without a sampled release before reaching the guard.
The 2 mm reserve partner has a genuine return at 6.374532 ms and keeps just two hits at all cuts.
The straight-flight partner has only one.
See [the single-foot challenge]($PHASE1/persistent/sole.json).

Changing only the initial ball velocity to match the translating boot removes even the first impact.
The surface is tangent, the inward free acceleration is supplied by turf, and the boot cannot recoil.
At 0.05, 0.2, 1 and 4 m/s, the caller reports 0/1/3/7/15/guard/guard hits across 1/2/4/8/16/32/64 parts.
The initially rolling 0.05 m/s control also fails.
Every reported time on the 1 m/s example is the boundary of an integration cut.
The maximum observed opening is zero.
The full-travel cases preserve this failure when reversed.
The otherwise identical cases with 2 mm available, a freely opening boot, 1 mm clearance, zero motion and straight flight each have zero hits.
These are direct diagnostic controls on the frozen caller and supply no independent validation credit.

The [smallest test]($PHASE1/persistent/bearing-repro.mjs), [full single-foot transcripts]($PHASE1/persistent/bearing.json), [continuous force reference]($PHASE1/persistent/bearing-bound.json) and [portable run]($PHASE1/persistent/portable-plus.log) separate this failure from the two-boot collapse.
Even a successful reduction of the impact sequence will be inadequate if the continuous load projects recoil the motor cannot deliver.

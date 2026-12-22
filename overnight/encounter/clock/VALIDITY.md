# Attempts, contact limits and checks

## Exposure

The [independent readback](independent.txt) found 120 distinct right-hand starting configurations before reflection.
The 96 pressure starts contributed 2496 trials.
The 24 separate response starts contributed 2640 trials across seven related conditions.
The combined 5136 records include both forms of no contest, both mirrors and every ablation.
There were 2242 different complete physical histories under the stored pose, ball, impact and stopping hash.
The other 2894 are repeats of a physical history within the matrix.
They remain in the paired comparisons and are never counted as new independent starts.

There were 7440 actor exposures.
Before the strict cutoff there were 4652 launches, 788 actual refused commands, 1998 declines and two censored decisions.
The original diagnostic trace contains two later declines on those censored records.
The [whole report](report/totals.json) separates them.
An inquiry that finds the gate closed is a wait and consumes a decision interval.
No new impulse or movement is added.

### Primary A decisions

The following table counts individual contested sides to show refusals and contact quality.
The denominator is 192 per command.
These sides cannot be used as independent paired draws.
Original miss is a complete marker path on which A launched but did not touch.
Strict miss requires independent completion.
Strict complete includes no-contact paths.

| A schedule | Launch | Refusal | Decline | Censored | Gate inquiries | Gate closed | Original complete | Original miss | Strict complete | Strict miss |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Private | 148 | 0 | 44 | 0 | - | - | 156 | 61 | 25 | 2 |
| Once at 200 ms | 136 | 56 | 0 | 0 | - | - | 161 | 64 | 36 | 8 |
| Hold from 200 ms | 170 | 0 | 22 | 0 | 440 | 270 | 157 | 76 | 30 | 14 |
| Once at 250 ms | 126 | 66 | 0 | 0 | - | - | 158 | 56 | 36 | 6 |
| Hold from 250 ms | 142 | 0 | 48 | 2 | 604 | 462 | 158 | 62 | 34 | 10 |
| Jitter once | 120 | 72 | 0 | 0 | - | - | 156 | 55 | 44 | 8 |

The original pressure clocks launched on tick 4 on 136 sides, tick 5 on 18 and tick 6 on 16 when held from 200 ms.
Private launch ticks ranged from 1 through 7.
The first available private positions arrived at zero, 50, 100 and 150 ms on 68, 52, 44 and 28 sides respectively.
For A there were 26 too-late declines, 16 off-line declines and two closed windows.
The two censored decisions on hold from 250 ms were in the original raw decline count.
The frozen one-shot clock was refused on at least one side of 28 draws.
Two of the three private-only gains over that one-shot clock involved such refusal.
The alternative hold recovered one of the three gains.

## Why no private clearance is physically verified

The 5136 frozen paths contain 3997 diagnostic impulses.
Only 116 occur strictly before their independent cutoff.
Of the 1767 strict complete paths, 1667 have no hit and 100 have a single compatible hit.
Another 16 earlier impulses belong to paths that become invalid afterward.
There are 3369 incomplete or censored paths.
All 3881 impulses at or after a cutoff are excluded from physical conclusions.
The older marker checks alone completed 4633 paths.
The difference measures the conservatism and disagreements of these checks.
It cannot establish a true scoring rate.

| Observation | Trial occurrences | Distinct histories | Underlying starts |
| --- | ---: | ---: | ---: |
| First incompatible nonzero surface gap beyond 2 mm | 3065 | 1321 | 107 |
| Wrong first boot or player | 4 | 4 | 2 |
| Missed incoming boot | 36 | 14 | 5 |
| Marker without supported incoming arrival | 25 | 9 | 3 |
| Occupied outgoing handover | 96 | 42 | 11 |
| Limb envelope stop | 168 | 79 | 12 |
| Simultaneous stop | 4 | 2 | 1 |
| Multiple raw contacts | 338 | 135 | 36 |
| Same actor appears again | 194 | 72 | 24 |
| Both actors touch in raw trace | 272 | 105 | 32 |
| Missed residual entry flag | 178 | 73 | 21 |
| Residual without original deep-overlap flag | 73 | 32 | 11 |
| Original marker overlap beyond 2 mm | 105 | 41 | 13 |

Rows overlap.
The [multiplicity breakdown](multiplicity.json) counts histories by their recorded physical hash, including diagnostic tails.
A surface category can be observed on a path already excluded by an earlier stop.
The actual first invalid instant in [cutoffs.csv.gz](report/cutoffs.csv.gz) is authoritative.
For 45 of 172 nominal limb or tie stops, another independent check already required an earlier end.
The four simultaneous records are 9884610 blind and late, chosen, both sides.
At step 123 or 1.025 s two landmarks of B share the same arrival fraction.
The right and left recordings were already censored by 0.828868 and 0.830255 s respectively.
[Reversing order and exchanging identities](tie.txt) preserved the stop with no impulse at the tie.
There is no conclusion about a real second contact from those tails.
The [original 51 microsecond failure](FAILURES.md) remains independently reproducible.

## Support and braking

On complete original marker paths the two main contested arms contained 147 and 151 impulses respectively across both actors.
Through-contact support failed on 19 of the private arm's impulses and 18 of the held arm's.
The longer support interval failed on 54 and 52.
Those conditional figures include impacts that the independent check would veto.
On strictly complete paths the private arm retained four impulses, two of which passed support.
The held arm retained eight, six of which passed.
A clean path and a supported action are separate events.

For A's credited marker transfers on the primary contested sides, private had 48 and retry 45.
All 93 exceeded the inherited 130 m/s^2 exit toe braking warning.
These counts are exposures and can share identical physical motion.
Median braking was 162.13 and 163.61 m/s^2 respectively.
The median best low-vertex horizontal displacement through contact was 0.414 and 0.345 mm.
Median heel excursion over the whole plant was 104.03 and 104.06 mm.
The heel marker can roll as well as slide.
No support force or actual friction work was measured.
All four stricter credited A sides belonged to retry and still exceeded the warning.
The [full-mesh check](recheck.txt) supports the measured contact-window drift, including the split at 5 mm.
It does not establish a plausible full-body recovery.

## Reproduction and leakage checks

- [All 83 targeted tests](tests-all.txt) passed in one single-threaded process.
  The [original 256 comparisons](linked-archive.txt) passed through the extra observer module with the same complete hashes.
- The study reconstructed 11644 decision prefixes without any later state or raw velocity.
  Before the first differing sight, the private decisions and delivered inputs agree in the speed and shutter controls.
  Blind and late alternatives preserved all [384 matched fixed and held trajectories](independent.txt) across the two mirrors, solo and paired cases.
- [Independent motor admission](admissions.txt) issued the actual physical request on 1545 distinct fresh motor states.
  It matched all 2038 contested held inquiries across both held schedules, including 1360 blocked and 678 admitted.
  It also matched all 2014 submitted A commands, including 394 actual refusals.
  Eighty-eight held windows declined without finding a gate.
- [Independent Python readback](independent.txt) checked every raw batch digest and all 336 independently reconstructed paired tables for eight endpoints.
  The [two independent repeats](repeat.txt) reproduced identical gzip bytes for 20 starts and 856 trials.
  The [post-opening accuracy test](recheck.txt) preserved identities, order, actor, first-contact classification and support on all 24 directed examples.
- The physics and private policy never receive these audits.
  The incoming shoe reader is reused only for identical release, motion, arm activation, physical extent and horizon after comparing the pose inputs.
  All 5136 solver and policy runs were executed.
  The first-entry reference required 1413 player scans after reuse.

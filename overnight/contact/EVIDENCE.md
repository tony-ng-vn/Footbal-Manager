# Evidence and failure boundaries

See [the short decision](HANDOFF.md) and [the machine-checked totals](RESULT.json).
Mass, motion, control and geometry stayed at the complete encounter baseline.
All measurements use SI units except where labelled.
A positive rate opens the gap.
A positive distance to the skin means the skin is clear.
A player can lose a genuine opportunity on a complete path.
No marker contact receives transfer credit on its own.

## What went wrong first

The unmodified replay reproduced all 42 archived timing paths and all nine paired paths, including the invalid aftermath.
The original floor probe, independent check and analytic reference outputs matched byte for byte.
The 42 timing paths contain 34 first hits, eight misses and 66 applied shoe impulses.
Of the 32 later impulses, 26 started more than 2 mm inside the ball.
Maximum depth was 72.859769 mm on 9867857 Left.
The first contact normal from an endpoint chord differed from the integrated surface normal by up to 4.165e-5 in vector norm.
Reconstructing the true normal did not change a separation sign.
See [baseline](baseline.txt) and [the initial failing checks](red.txt).

Every first shoe impulse initially opened the shoe contact.
Twelve sent an already grounded ball down into the pitch.
For four, the floor response reversed the opening even with freely recoiling shoe mass.
The left near rate changed from +4.256 to -4.767 m/s relative to the measured path and remained -2.240 m/s with recoil.
For left 9867857 it changed from +2.263 to -1.768 m/s and remained -0.424 m/s with recoil.
The near case still closed without pitch grip alone or without pitch bounce alone.
The first sixteenth of the unused time already added about 1.94 mm of overlap.
A finer step cannot remove an inward derivative at zero elapsed time.

## Preserve the histories, including the failures

[Timeline](results/timeline.csv) holds the 81 original applied shoe contacts on all 51 paths and all 144 new instants, including pitch-only events.
Original records at the boundary and in the diagnostic tail have explicit status labels.
[Shoe ledger](results/shoe.csv) gives centre distance, skin gap, speeds, separation after 1 ns and 1 microsecond, opening to the next shoe, reaction and work for every new shoe entry.
[Phase ledger](results/phases.csv) gives all 432 phase rows.
[Full history](results/history.json.gz) holds every marker gap and label at each event, incoming and outgoing states, pressure, time, step fractions, original invalid boundary and the one-step witness.
The path-only replay holds the recorded motions fixed through two seconds so that failures can be diagnosed in full.
[Screened cases](results/anchors.csv) show the separate live claims, including stops, original and revised transfer tests, launches and misses.
Never use a diagnostic tail as evidence for a later action.

| Motion and side | Old shoe entries | New shoe entries | First prescribed separation m/s | Live interpretation |
| --- | ---: | ---: | ---: | --- |
| Near fixed Right | 2 | 1 | +1.129403 | One controlled transfer |
| Near fixed Left | 2 | 1 | +1.129403 | Mirrored transfer |
| 9867857 chosen Right | 14 | 6 | +0.448647 | Declined swing, ordinary gait |
| 9867857 chosen Left | 16 | 7 | +0.467444 | Declined swing, ordinary gait |
| 9867859 chosen Right | 2 | 2 | +0.637998 | Left then right toe, later shin veto |
| 9867859 chosen Left | 2 | 2 | +0.638002 | Right then left toe, later shin veto |

In the near case, both new onsets are at 0.6851021205 s on their respective paths.
The original next sample was already 26.662 mm inside.
The full work example is in [Physics](PHYSICS.md).
A downward contact normal does not require a descending toe.
In 9867857 the right and left toe centres were rising at about 0.325 and 0.370 m/s while their normals pointed down with z components about -0.652 and -0.641.
The toe still compressed the ball into the pitch.

All revised 9867857 entries are below in seconds.
The shortest interval between these entries was 5.610 ms.
The smallest sampled opening to a later entry was 0.17345 mm.
These positive geometric openings say little about separation of real compliant shoe material.

    Right  0.723474696  0.750574843  0.773145046  0.802534519  0.810347882  0.819727800
    Left   0.724063304  0.763790179  0.769400295  0.784895207  0.801452867  0.810864906  0.819565891

In 9867859 Right the ordinary left toe met the ball at 0.641464812 s and the right toe followed at 0.670687725 s.
On the opposite side the events occurred at 0.641462239 and 0.670687826 s.
The first toe opened by about 30.22 mm before the other arrived.
There is no time lockout.
A right shin bound at 0.677994563 s still ends the right live trial, compared with 0.678038546 s originally.
Both contacts survive that boundary, and neither side gets transfer credit.

## The other player's toe

The archived [one-step witness](../encounter/solver-witness.json) and [nine clips](../encounter/replay/residual-9868816.jsonl.gz) agree on the two recorded poses, first impulse and later invalid impulse.
At 0.717415212 s B had hit but A was still 0.271130 mm clear.
The original residual chord put A's crossing at 0.717466138 s.
The owner's refined estimate was 0.717466226 s.
A's diagnostic impulse at 0.725 s was already 29.279808 mm inside and cannot be accepted.

In the revised active 9868816 Right, B committed at 0.15 s and A at 0.20 s.
Both entries are in step 86, tick 14, substep 2.
The active and fixed versions match and both mirror in time.

| Player and marker | Fraction | Time s | Centre distance mm | Final opening m/s | Skin gap mm |
| --- | ---: | ---: | ---: | ---: | ---: |
| B left toe | 0.089793676 | 0.7174149473 | 165.000 | +4.076278 | -3.003 |
| A right toe | 0.095965941 | 0.7174663828 | 165.000 | +2.164257 | +14.017 |

At B's new contact A was about 0.27334 mm clear.
The 51.436 microsecond delay is a separate moving crossing in this rigid geometry.
Both impulses have zero additional driven bearing.
A's second hit passes the existing transfer test in the active pair.
It cannot count as an uncontested clearance because B got there first.
With B turned outward the order reverses to A at 0.717447803 s then B at 0.720523068 s.
All six originally failed arms on this one draw now reach both events without an invented tie.
The visible skin measurements make a real double strike at these instants uncertain.
See [the replay](results/history.txt), [skin results](results/skin.txt) and [saved limb and player outcomes](results/anchors.csv).

## Other people can still win or miss

- On 9868503 A launches at 0.20 s and makes a supported solo contact at 0.777784253 s.
  Active B launches at 0.15 s, contacts at 0.691476044 s and leaves A's attempted swing 720.939 mm clear.
  B wins the transfer.
  A passive B reaches the deflection at 0.803206529 s, while shifting B by a half cycle leaves it 109.675 mm clear.
- On 9868602 A's 0.562868377 s contact still produces a later B decision at 0.65 s and a supported B contact at 1.195376980 s.
  One tick of lag makes B decline and miss the path by 90.299 mm.
  The simpler simultaneous model had lost this response.
- The 126 existing offsets around 9868102 represent one draw.
  Complete paired arms rose from 107 to 126 and complete B-only controls from 117 to 126.
  Cases where A changed B's actual touch relative to the matching isolated stride rose from 70 to 79 with none lost.
  All seven A-first residual misses were restored in step 87.
  Three then returned to A in step 88.
  A credits rose from 37 to 43 while B had no credited swing.
  The A motion, command and first-hit control checks had zero mismatches.
  Ten direct first exits changed angle by over one degree.
  See [the offsets](results/late.txt) and [complete arm data](results/late.json.gz).

## All archived live arms

The original timing scorer could continue through an unsupported state.
The comparison here applies the encounter validity and limb screen to both versions.
The separate nominal timing measurements are in [the full tally](results/summary.json).
All 1332 original timing arms were rerun, including their raw tails where the screened path stops first.
For the 2528 encounter arms the candidate ran every condition.
The original 192 active arms were also rerun and compared against the stored outcomes.
Other originals use the frozen arm results.
Pre-contact movement, ball and command checks found no difference where both paths were executed.
No decision status, reason or launch tick changed in the recorded arm comparisons.

| Group | Arms | Complete before | Complete after | Remaining stops |
| --- | ---: | ---: | ---: | --- |
| Timing controls | 180 | 154 | 164 | 14 body, 2 driver |
| Timing validation | 192 | 182 | 190 | 2 body |
| Timing final | 384 | 350 | 378 | 6 body |
| Timing broad | 576 | 482 | 540 | 36 body |
| Encounter validation | 1024 | 924 | 972 | 46 ball and limb, 6 limb envelope |
| Encounter broad | 1024 | 938 | 988 | 28 ball and limb, 8 limb envelope |
| Encounter return | 320 | 250 | 314 | 6 ball and limb |
| Encounter open | 160 | 160 | 160 | 0 |

In timing, 650 launches and 64 completed misses stayed unchanged.
The raw count of arms with a shoe entry fell from 961 to 941.
All 20 switches ended at an earlier veto.
The count of completed arms with an entry rose from 809 to 913.
Support failures classified as unsupported rose from 111 to 131 and cases of unknown support fell from 124 to two.
Credits rose from 390 to 394 and longer credits from 156 to 158.
Chosen and fixed paired-side timing credits on the 64 final draws stayed at 50 and 44.
On the 96 broad draws the corresponding numbers were 26 unchanged and 7 to 8.
The right concealedFast fixed drive needed 84.031 J for a 65.544 J allowance.
Both sides stopped and received no later credit.

In the encounter set 1983 arms had a first shoe entry in both versions.
Completed arms with entries rose from 1733 to 1895.
A credits rose from 909 to 985 and B credits from 223 to 225.
A launches stayed at 1560 and B launches at 564 in the arms containing each person.
Completed misses stayed at 112 for A and rose from 193 to 195 for B.
Both additional misses were the opposite-phase B on 9868512, previously invalid.
A's unsupported labels increased from 228 to 250 and B's from 82 to 86.
These are labels under a separately measured plant test.
An admissible marker impulse cannot establish support.
See [summary](results/summary.txt) and [exceptions](results/details.json).

## Timing and direction costs

The prespecified flags are over 100 microseconds of timing difference, over one degree of horizontal exit direction or a changed forward gate at any angle.
Only matching player, foot and landmark prefixes are timed.
The archived direct exit is before any subsequent pitch reaction.
The candidate exit includes all loads at that timestamp.
Both conventions are retained.
A second comparison advances the old downward ground exit by 1 ns using the original motion to include that reaction.
This is a sensitivity check and leaves the original scores unchanged.

| Scope | First time flags | First direct angle flags | First forward losses / gains | Later time flags | Later direct angle flags |
| --- | ---: | ---: | ---: | ---: | ---: |
| Archived timing, including diagnostic prefixes | 0 | 90 | 20 / 3 | 99 | 76 |
| Archived encounter, including diagnostic prefixes | 0 | 98 | 18 / 0 | 27 | 96 |
| Both archived runs complete | 0 | 87 | 14 / 0 | 12 | 29 |
| All new arms | 0 | 11 | 2 / 0 | 2 | 10 |
| Both new runs complete | 0 | 9 | 0 / 0 | 0 | 8 |

Two later forward gains and zero later losses appeared in the archived direct comparison.
There were 123 timing and 104 encounter changes to the sequence, all on arms that were already incomplete.
Matching first times moved by at most 5.803 microseconds for archived timing and 1.875 for archived encounters.
Diagnostic timing differences in later contacts reached 131.377 ms and 28.554 ms respectively.
A stopped original is not a trusted reference for later contacts.

All 1158 archived downward first exits were checked.
Among the 320 timing and 553 encounter downward first exits complete in both versions, the largest post-pitch horizontal differences were 0.00471 and 0.00127 degrees.
No angle flag or forward loss remained on those complete first exits.
Including initially invalid arms still gave 49 timing and 52 encounter post-pitch angle flags, as high as 73.59 and 42.31 degrees.
Of 241 matched later contacts on complete paths, 29 direct flags fell to zero after pitch response.
The largest such angle difference was 0.637 degrees.
Twelve later contacts on 9868520 and 9868803 still shifted by more than 100 microseconds, up to 384.315 microseconds.
Of 40 new common later contacts the maximum time difference was 19.089 microseconds and the largest post-pitch angle difference was 0.122 degrees.
The two new direct forward losses came on the recovered fixed 9879508 arms.
Two new later timing flags involved invalid originals.
See [all downward exits](results/all-down.txt), [later events](results/limits.txt), [new measurements](fresh/verified.txt) and [the raw exceptions](fresh/details.json).

## Independent arithmetic and subdivisions

The separate Python reader reconstructed every recorded pose bracket, free segment, contact point velocity, grip, normal work, reaction, recovery, reimposed path cost, gravity support and end state.
On 51 diagnostic paths it checked 12384 free spans, 144 contact instants, 62 shoe entries, 27 induced responses and 15 driven bearing responses.
The 62 split into 47 unopposed and 15 on paired recordings.
Every shoe opened over the first microsecond.
The maximum 1 ns derivative discrepancy was 4.43e-7 m/s.
The maximum errors were 3.89e-16 m for contact distance, 4.09e-14 J for work, 2.31e-15 kg m/s for linear impulse and 4.75e-16 kg m^2/s for angular impulse.
There was no unearned free-motion gain, pressure overrun or cone failure above the stated tolerance.
All reverse-path runs had identical ball and hit histories.
The full residuals are in [ledger](results/ledger.json).

The 138 distinct event intervals were rerun from the same incoming states at 2, 4, 8 and 16 subdivisions.
All 552 comparisons preserved order and passed the local limits.
The largest differences were 0.1462 microseconds, 0.000212 mm and 0.0000869 m/s.
All 204 whole-path comparisons preserved the shoe sequence with no stops.
The whole-path position or speed thresholds still flagged 47, 47, 49 and 51 paths out of 51 by partition.
The largest accumulated differences were 11.751 microseconds at contact, 7.2163 mm in final position and 0.01091 m/s in final speed.
The inherited flight and rolling integration is step dependent.
See [splits](results/splits.txt) for individual maxima.

Retesting all 34 identical incident states on dry, slow and slick pitches left four original inward rates and zero revised ones on each surface.
For the 42 solo and nine pair clips with the entire rolling release changed by the surface, slow changed 10 and six sequences respectively, slick one and zero.
All retained their first-hit or miss classification.
A separate +0.15 m/s lateral release with matching rolling spin lost eight solo first hits and two paired first hits.
The -0.15 m/s version gained four solo first hits and lost two, retaining the pair count.
No marker followed the changed release to rescue a shot.
See [sensitivity](results/sensitivity.txt).

## Stress cases and unresolved states

The 576 imposed states cover a stopped ball, rolling, sliding and reverse spin, three headings, two approach speeds, three surfaces, eight normal heights and both anatomical sides on identical states.
The two sides agreed exactly.
There were 358 completions, 72 incompatible vertical drives, 102 work stops, six pressure stops, 32 iteration stops and six missing releases.
All 72 upward cases at each of z = 0.15 and 0.30 completed.
Seventy of 72 level cases completed.
The four differences at four subdivisions only changed which limit stopped an almost vertical jam at z = -0.999.
No admitted event count or success classification changed.
The separate weak 0.35 m/s input stopped for work through 64 subdivisions.
The focused tests also cover a stationary ball under a descending shoe, no sweep, a wide miss, an interior crossing with clear endpoints, a landing before a shoe, a knot without release and a tied pair with no arbitrary winner.

On 162 simultaneous closing toe and pitch inputs, 135 were admitted and 27 rejected.
Reversing contact order changed no admission or reason, with at most 6.35e-14 m/s difference in accepted velocity.
This checks one shoe plus one plane.
It does not authorize arbitrary tied boots.
See [stress results](projected-controls.txt), [weak stop](results/weak.txt) and [simultaneous controls](results/limits.txt).

The archived simultaneous frictionless free-shoe calculation agreed with the independent block solution on 1008 synthetic comparisons within 1.71e-13 and on the 34 recorded incidents within 7.82e-14 in the reported SI quantities.
The selected propagation of compression into a resting support is a different rigid limit.
Even with shear and pitch restitution disabled, its free exit differed from that joint ideal on 18 of 34 inputs, by up to 4.193 m/s.
That is material uncertainty in the law.
The one-dimensional free control reproduced 24 impacts through 7.33377208475 ms with maximum time error 3.47e-18 s, both original and mirror.
Equal masses ended after two impacts and elastic masses after five.
Stopping at a finite number of impacts cannot establish finite-time collapse.

Across the archived live and new runs there were 12 groups with multiple entries on the same boot in one motion interval, all on two archived draws.
On 9867851 the same ordinary toe returned six times on the right and five on the left under three arms.
The six-entry group had a minimum measured opening of 3.18 micrometres and minimum delay of 17.708 microseconds.
Its combined demand was 12.2662 of 32.1326 J and 0.2440 of 12.6753 N s.
On 9868828 both boots contributed to a four-entry sequence in one interval across three arms.
All groups retained counts through 16 subdivisions and none exceeded a single interval allowance in the aggregate audit.
These geometric breaks are below any established material resolution for this lab.
No additional swing follows from counting them.
See [repeated loads](results/cycles.txt) and [the driver table](results/driver.csv).

## Frozen independent test

The initial and pre-freeze checks found no overlap with ten registered ranges.
The only number-like findings outside the assignment were hexadecimal substrings in the compression evidence.
The predeclared [selection](SELECTION.md) and [seal](seal.txt) cover 100 sources and assets and 89 evidence or tool files.
The seal was made at 09:53:06 UTC before the first new draw.
Neither physical code, scoring, poses nor generator changed after it.
The [reader correction](CORRECTIONS.md) supplied missing role labels from saved configurations only.

| Draws inclusive | Type | Number of arms | Complete before | Complete after |
| --- | --- | ---: | ---: | ---: |
| 9879500-9879515 | Ordinary unopposed | 96 | 94 | 96 |
| 9879600-9879615 | Wider unopposed | 96 | 82 | 86 |
| 9879700-9879715 | Ordinary encounter | 192 | 182 | 182 |
| 9879800-9879815 | Wider encounter | 192 | 182 | 184 |
| 9879900-9879931 | Oblique unopposed | 192 | 192 | 192 |

The eight recovered arms were fixed 9879508, chosen 9879600, stride 9879609 and fixed 9879815, each on both sides.
All previously complete sequences survived and all launch, decision, motion and pre-contact input checks matched.
The only new solo credits were the two sides of 9879600.
Longer solo credits stayed at 20.
The 384 paired arms retained 148 A and 44 B credits and 28 completed misses for each person.
The 192 oblique arms produced zero hits including 34 launched misses.
The new failures were 20 ball and limb cutoffs and eight limb envelopes, all already incomplete in the baseline.
The word new here refers to the input set.
No new previously valid arm failed.

The independent reconstruction checked 1090 instants, 504 shoe entries, 158 induced responses and nine bearing loads.
The largest work discrepancy was 7.82e-14 J, contact distance error 4.17e-16 m and immediate sign violation zero.
All 768 repeats matched, including 64 reversed active pairs.
See [full summary](fresh/summary.json), [audit and all cutoffs](fresh/arithmetic.json) and [determinism](fresh/repeat.txt).

## The visible boot remains an independent problem

The existing headless Three.js skin calculation was evaluated at each of the 62 exact event states.
Each event was queried in isolation so that the older one-hit reader could not erase a second contact.
The measured values span -12.316 to +15.838 mm.
For the right controls the near gap was +3.746 mm, first 9867857 was +14.050 mm, and the two 9867859 contacts were +13.936 then +0.097 mm.
For 9868816 B was 3.003 mm inside and A was 14.017 mm outside.
An exact sphere crossing does not establish that the skinned surface is in contact, that it can sustain this load, or that the real shoe recoils as prescribed.
Only instantaneous mesh distances were checked.
Continuous skin sweeps and compliance remain unverified.

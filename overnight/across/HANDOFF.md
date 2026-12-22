# Keep the new trigger in the lab

On 32 fresh sideways passes, the sighted runner produced a supported forward touch in both mirrors **once**.
The clock with the same plant requirement did it **three times**.
Across 64 side trials the sighted rule made two unsuccessful swings against 40 for the clock, but lost two crosses that passed the short support check.
No arm made a credited second play on any of the 1,792 frozen paths or 448 slower repeats.
This is one real two-foot runner on a fixed line, with no opponent, side-step, second request or match integration.

**Next test the kick blend on the supporting leg.**
For 32 distinct active forward paths from the main panels, the supporting ankle, heel, toe and plant records were identical to ordinary stride.
Yet the median lower bound on material movement over the whole plant was 41.4 mm with the kick and 0.19 mm on the matched stride.
A separate no-ball check reproduced the difference by changing only the action mixture and kick clock used for the numerical pose.
The same pattern held on 22 slower paths.
These are geometry bounds, with unknown load and force.
Check the same anchors, both mirrors, shoe contact, lift and next landing on 9883414 and 9883509 before trying another trigger.
Preserve the recorded ball when diagnosing the pose.

## Three recordings to inspect

- In [fresh starts](replay/fresh.jsonl.gz), lines 1-3 show the same 8.04 m/s pass.
  Ordinary stride missed, a 150 ms request caught it with the heel and sent it backwards, and a 200 ms request sent it forward with the toe.
  The runner then advanced 1.425 m while the ball finished 4.081 m away after half a second.
- In [the second-contact study](replay/second.jsonl.gz), lines 1-4 show a narrow development exception.
  The clock committed before an incidental touch and made another contact 284 and 291 ms later on the two mirrors.
  Both missed the longer support requirement.
  The matched ordinary strides never returned.
- In [the lift traces](replay/lift.jsonl.gz), the support boot rose above the 3 mm band for three complete intervals on each mirror while its anchor persisted.
  Neither passive counterpart did so.

The [full findings](FINDINGS.md) cover the speed, obliquity, lane, phase, stationary runner, delayed sightings, tracking start and actual second-play exclusions.
The [measured tables](MEASUREMENTS.md) give both gains and losses, common clean comparisons, support checks, overlapping warnings and a single outcome per side.
The [replay guide](REPLAY.md) indexes 52 complete, headless recordings.
The [ledger](ledger.csv.gz) links each attempt to its matched stride.
The [feedback](feedback.json), [plan](PLAN.md), [freeze](freeze.json), [corrections](CORRECTIONS.md) and [gate](gate.json) retain the failed alternatives and the decision rule.

## Reproduce or review

The [assigned checkout]($EXPERIMENT_CHECKOUT) is at fa0d8af952a83b95c6d4e3617247448be6d6aa90 with the local experiment already applied.
Use [across.patch](across.patch) alone on the clean base, or [across-increment.patch](across-increment.patch) on the exact [timing tree](../timing/timing.patch).
The [patch check](patch-check.txt) proved both routes produce identical bytes and reverse cleanly.
Only nine new laboratory files are in the increment.
No default, locomotion or solver change was made by this study.
The original checkout, archives and shared installations are unchanged.

All 55 movement and timing tests and five strike tests passed.
The six frozen panels reproduced byte for byte with 537,600 physical steps and 1,249 impulses checked.
The existing time reader recovered all 12,532 saved endpoints and 40 clip impacts.
No browser, rendering, gameplay release, remote write or new installation was used.
The [reproduction guide](REPRODUCE.md) includes exact commands and the read-only sources.
The [result receipt](RESULT.json), [checksums](CHECKSUMS.sha256) and [resource ledger](compute.jsonl) record the verified scope, elapsed time and CPU use.

# Letting the original pass roll farther

**Keep the delayed contact test in research.**
Another 321 mm of ball travel left Away 6's closest marker 232 mm clear in seed 2201.
With player interactions held to the match motor, the ball reached the left sock at +120.413 ms.
The apparent heel hit came 0.134 ms later and gets no credit.
The full physical replay is unresolved from release because two other players' thigh bounds already overlapped.

A later boot arrival is possible on other original passes.
Six of 36 original teammate passages and three of 32 fresh ones had the same receiver's shoe arrive first before any earlier warning.
None did so by the old instant.
These are first arrivals only.
Measure the actual plant and leg phase and narrow the player collision bounds before considering a change to match contact.

## Follow the 2201 pass

The [original stock result](../HANDOFF.md) and [receipt](../receipt-2201.json.gz) are unchanged.
The pass is an imposed input because the gait model cannot explain the original strike either.
The clock below is the match clock in seconds.
Positive delays start at the original touch.
The last four rows describe the separate experiment with player interactions fixed.

| Time | Observation |
| ---: | --- |
| 4.715341770 | Away 11 launches to Away 6 at 13.268682 m/s after requesting 9.618268 m/s and achieving 9.5 m/s of swing. |
| 4.715341770 | The strict audit stops at Away 7's right thigh and Home 11's left thigh, 35.349 and 35.887 m from the ball. |
| 6.050787320 | At step 726 plus 0.094478441 the ball is moving at 6.551431 m/s. Away 6's right toe is 404.209 mm clear. The incoming state survives and the stock impulse is removed. |
| 6.100000000 | The six remaining partial or whole intervals on the issued command add 49.213 ms and 320.740 mm of travel. All 22 runners miss. The nearest marker is now the left toe at 232.057 mm. |
| 6.100000000 and 6.150000000 | Using only new observations, Away 6 chooses receive and then chase. The last actual toucher remains Away 11. |
| 6.171200328 | At step 740 plus 0.544039403, after 778.880 mm, the first surface is a left sock triangle. Ball speed is 6.385712 m/s and closing speed is 3.651802 m/s. |

The [contact witness](witness.json) identifies face 19590, vertices 10194, 10195 and 10213, weighted to the left foot and lower leg.
At that instant the closest visible heel is 3.958 mm clear and the sphere marker is 0.666 mm clear.
Home 10's root is 0.995 m away and the nearest rival surface is 455.131 mm clear.
Neither leg retains a plant across the heel marker interval.
The [independent marker measurement](results/role.json) gives a left heel entry at +120.547504 ms.
Subdividing each marker interval sixteen ways still puts it 133.643 microseconds after the sock.
Do not continue any physical play through that obstruction.

The original viewer showed a 0.054 mm shoe overlap at the old instant with its event cue.
The unassisted fitted shoe was 396.422 mm clear in the [earlier presentation check](../trial9.json).
The delayed measurement uses neither that cue nor a subsequent pose correction.

## What did and did not transfer

- **Same role, real opportunity.**
  In 2203 Away 7's 12.676 m/s pass reached Away 6's right forefoot at 6.162213 s, +60.325 ms, before the right toe marker at +62.141 ms.
  The ball was moving at 6.067 m/s and closing at 5.763 m/s.
  The left anchor stayed held and its sole was 0.013 mm above ground.
  This is the earliest clean gain by match clock in the original group.
  Only one of four alternate Away 6 clocks also produced a clean boot first.
- **Exact negative.**
  Restarting independently at Away 6's stock pass at 8.059232 s in 2201 preserves Away 8 as target and Away 9 as actual recipient.
  Beyond the 8.520132 s touch, all surfaces stayed clear through +250 ms and the nearest marker missed by 176.516 mm.
  All six changes to phase, cadence or gait speed retained this miss.
- **Subsequent loss.**
  Starting separately at Away 9's original touch, the Home 10 strike at 10.691667 s was also unsupported.
  A sleeve and hand warning stopped the strict reading at 9.815747 s.
  Holding player interactions fixed gave a 67.587 mm marker miss and no surface entry through +250 ms.
  These three [2201 cuts](replays/focal.json) are independent.
- **Fresh gain.**
  In 9894600 with ends reversed, Home 11 named Home 6 but Home 10 was the original toucher.
  Home 10's right forefoot arrived at +19.513 ms on the issued command, ahead of the right toe marker at +20.716 ms.
  Launch, arrival and closing speeds were 13.761, 8.586 and 7.014 m/s.
  The left foot was unanchored with 69.370 mm of clearance above ground.
  All six gait changes kept the same player first.
- **Fresh loss.**
  In normal 9894600, Away 4 named Away 8 and the original ball went to Away 2.
  Home 10's right forefoot reached the free ball first at +180.546 ms, with 146.030 mm to the nearest opposing surface.
  No later race, rebound or possession is inferred.

## Count the warnings as well as the gains

Each row counts the same actual stock teammate arriving first by the stated horizon.
The final four columns partition the eligible rows by their first outcome through +250 ms.
Strict stops at any earlier player warning anywhere on the pitch.
Conditional retains the original player motor interactions and still vetoes every earlier non-shoe surface.
A clear result ends the interval with no entry.

| Evidence | Eligible | By old time | By command end | Same boot wearer | Rival | Clear | Earlier warning or body |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original strict | 36 | 0 | 0 | 6 | 0 | 1 | 29 limb |
| Historical strict | 38 | 0 | 1 | 10 | 0 | 1 | 27 limb |
| Fresh strict | 32 | 0 | 1 | 3 | 1 | 1 | 27 limb |
| Original conditional | 36 | 0 | 2 | 30 | 0 | 5 | 1 sock |
| Historical conditional | 38 | 0 | 5 | 34 | 1 | 3 | 0 |
| Fresh conditional | 32 | 0 | 1 | 27 | 1 | 4 | 0 |

The opposite foot retained its plant in 2, 4 and 0 of the strict same-player entries respectively.
An anchor provides no force or balance measurement.
The fresh three include one direction pair for Away 2 at +101.121 ms and a gain for a receiver other than the named target.
Each of two fresh starts has three related versions.
These counts cannot estimate a general success rate.

### Delay histogram for the same stock teammate

Each bin excludes the lower end and includes the upper end, in milliseconds.

| Evidence | 0 to 50 | 50 to 100 | 100 to 150 | 150 to 200 | 200 to 250 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original strict | 1 | 5 | 0 | 0 | 0 |
| Historical strict | 2 | 7 | 0 | 1 | 0 |
| Fresh strict | 1 | 0 | 2 | 0 | 0 |
| Original conditional | 6 | 20 | 4 | 0 | 0 |
| Historical conditional | 12 | 18 | 3 | 1 | 0 |
| Fresh conditional | 12 | 12 | 3 | 0 | 0 |

All 45 [original](data/original.csv), 49 [historical](data/heldout.csv) and 42 [fresh](data/fresh.csv) strikes remain available, including opponent, self and after-window labels.
Only the pre-existing open, middle and closing teammate labels enter the table.
The [audit](AUDIT.md) explains the timing, failure cases, independent challenges, sources and proof hashes.

## Repeat and inspect locally

Run this command from the same machine with the reviewed checkout and existing shared dependencies.

```sh
bash $PHASE1/transfer/later/repeat.sh
```

The default reruns the three 2201 comparisons under the shared guard and checks every output byte.
Add `--fresh` to rerun the six new configurations.
Both modes passed.
Additional `--original`, `--heldout` and `--all` options are provided for a separate authorized budget.
The composite mode was not executed end to end.

Start offline with [four short witnesses](witness.json) or [the 120 Hz inspection rows](coordinates.csv).
The coordinates include the release, a separate short approach and the last fractional step.
Pitch coordinates are in metres, yaw is in radians from +X, left at yaw zero is -Y, and the ball height is its bottom.
Add 0.11 m for centre height.
The stock actor is a comparison label.
Observe the strict stop time before reading the independent conditional coordinates.
The [validation](validation.json) and [independent check](checks/ledger2.txt) cover 359 instants and 1,436 foot records.

Use [later-full.patch](later-full.patch) alone on fa0d8af or [later-increment.patch](later-increment.patch) after [the original transfer patch](../transfer.patch).
Both routes produce the same 41 research files and tests.
There are no gameplay edits, installations or published changes.
See the [effective proof](effective-proof.json), [checksums](SHA256SUMS) and [13 rounds of feedback](feedback.json).

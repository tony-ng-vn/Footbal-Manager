# Were the early sightings enough?

**The first 250 ms alone reproduced one of six changes between passing and carrying.**
The remaining observations alone reproduced all six, with the same passing targets.
At these cuts, adding the early part back to the later observations never changed the selected kick.
This [follow-up](protocol.md) explains decisions already observed in a development sample.
It gives no reason to ask the player to wait before looking.

## What counted as early?

We replayed the [original comparison](../README.md) with both sensors watching the same physical path.
Time starts at the decision to receive.
The first new view arrives 50 ms later.
In the early comparison the sensor gets the inside glance through the split and the usual gaze afterwards.
The late comparison reverses those roles.
Both keep every observation, including the one at the choice.

At the [first new kick choice](../choice/README.md) we replaced only the opponent records.
The player still had the usual ball, teammates, run estimates, body and [scoring rules](../values/README.md).
Of 90 opportunities, 40 had no new choice and one had differing earlier intentions.
All 49 comparable choices came after 50 ms.
One unchanged carry at 100 ms ended before the primary split, leaving 48.

| Press | Split | Decisions with a later view | Early pass gains / losses | Later pass gains / losses | Same switch from either part |
|---|---:|---:|---:|---:|---:|
| 0.64 | 50 ms | 26 | 0 / 0 | 4 / 0 | 0 |
| 0.86 | 50 ms | 23 | 0 / 0 | 1 / 1 | 0 |
| 0.64 | 250 ms | 26 | 1 / 0 | 4 / 0 | 1 |
| 0.86 | 250 ms | 22 | 0 / 0 | 1 / 1 | 0 |

The two splits reuse the same situations.
The early part changed six aims and four requested swing speeds at 250 ms, counting the switch to passing.
At both splits the late part alone reproduced the complete choice including aim, swing and eligible teammates in every comparable case.
Reconstructing just the later observations can still leave different defender records.

## Inspect the six switches

Each row below compares a carry with the named pass except the final row, where the pass became a carry.
The early column is the first split where updating through that point reproduced the new action and recipient.
The late column is the last split where updating strictly afterwards did so.
All times are milliseconds from the decision to receive.
These times describe the recorded views and cannot prescribe a time to turn.

| Opening | Press | Receiver | Tick | Choice | Pass target | Early | Late |
|---|---:|---|---:|---:|---|---:|---:|
| 78700000 | 0.64 | Away 7 | 820 | 1000 | Away 8 | 750 | 750 |
| 78700003 | 0.64 | Away 6 | 823 | 900 | Away 5 | 250 | 500 |
| 78700004 | 0.86 | Home 8 | 469 | 950 | Home 6 | 550 | 600 |
| 78700005 | 0.64 | Away 4 | 159 | 950 | Away 9 | 550 | 650 |
| 78700005 | 0.64 | Away 6 | 357 | 700 | Away 10 | 300 | 300 |
| 78700007 | 0.86 | Away 8 | 219 | 850 | Away 7 | 550 | 400 |

For Away 6 in opening 78700005, the first 250 ms gave a carry.
At 300 ms either part gave a pass to Away 10.
At 350 ms the later part gave a carry even though every last sighting matched the full glance.
Only the motion estimate for Home 10 differed.
The [sensor](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/perception/sight.ts#L8-L14) needs two sightings at most 250 ms apart to measure velocity.
The two live branches requested a pass 750 ms apart and struck 669.764 ms apart.
Neither made a direct reception.

Other splits expose exceptions.
In opening 78700003, early observations through 150 ms suggested Away 4 before the target changed to Away 5 at 250 ms.
At press 0.86 in that opening, Home 4 at tick 860 chose a carry with both complete views.
Only the later observations after 450 ms suggested a pass to Home 5, and moving the split to 500 ms removed it.
In the final row neither part alone reproduced the change to carrying at 450 or 500 ms.

Later gaze directions reflect the earlier choices of each original policy.
These reconstructed views may be impossible to achieve with a new head turn.
The choice time is fixed, and no reconstructed choice feeds back into a match.
The [live study](../README.md) still lacks high-pressure coverage for a timing conclusion.
It used one unfamiliar squad and predates changes to defending and the offside estimate.

## Reproduce

Start with the [pilot trace and archived sources](../README.md) from the repository root.
Fetch this additional commit if missing.
Replace PATH/TO with the pilot output directory.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin cafb7a6585d7ea3835c089cff0c479368ecab61b
bash research/intelligence/stopping/receiving-glance/reproduce.sh --windows PATH/TO/openings.jsonl
```

Open `report.html` and use the split control in 50 ms steps.
The pitch buttons compare observations on the original paths independently of that control.
Read `windows.json` for 964 splits including the two endpoints of each choice.
The file has SHA-256 `e30bce5a824d43842c4f017b2a9cafa355b0ae6bcc4aa240e6cff034cfe6fa74`.
The [summary](results.json) in `timing.json` separates all 16 combinations of opening and press.
The command also checks the earlier eligibility, choice and score files.

One low-priority worker on macOS arm64 replayed 32 original paths from development openings 78700000 through 78700007.
The archived recount took 64.39 s using 63.62 CPU seconds.
The first command-line rerun took 66.22 s using 65.82 CPU seconds.
The final run with the split viewer took 65.73 s using 65.39 CPU seconds.
All eight data files matched byte for byte.
No new match, training, validation, reserved opening or controller selection was used.

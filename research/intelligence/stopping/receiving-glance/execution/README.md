# Which pass did the receiver actually attempt?

**Across 16 pairs of strikes targeting the same teammate, the player first requested the pass at exactly the same time.**
Thirteen strike times matched exactly.
In the other three, the aim changed and the strikes were 0.021 to 0.044 ms earlier.
In the remaining pair the glance brought the strike forward by 669.764 ms and changed the intended teammate.
This is one unfamiliar squad on development openings.
The sample still falls short of the [pilot timing rule](../protocol.md).

## One large change

In opening 78700005 at press 0.64, Away 6 decided to receive on tick 357.
All times below start at that decision.
Both players made their first choice at 700 ms.

| Event | Usual gaze | Inside glance |
|---|---:|---:|
| First choice | Carry | Pass to Away 10 |
| Pass choice in force at contact | Away 11 at 1600 ms | Away 10 at 700 ms |
| First positive pass request | 2100 ms | 1350 ms |
| Pass strike | 2389.606 ms | 1719.842 ms |
| Time from request to strike | 289.606 ms | 369.842 ms |
| Direct reception | No | No |

The pass choice moved forward by 900 ms.
The request moved forward by 750 ms.
The foot then took 80.236 ms longer to get the ball away.
The glance also made Away 11 eligible, but the full policy chose the already eligible Away 10.
These two strikes do not measure the execution speed of the same pass.

## From a change in memory to a strike

The [earlier comparison](../choice/README.md) changed just the defender records on the usual path.
The full policy also changed what the player saw of teammates and could change later decisions.
Among 90 paired situations, the same 40 ended without a new choice on either path.
One pair already had different intentions and remains excluded from the comparison at the first choice.
In the 49 matched cases the player made the first choice at the same tick.
Relative to the result with just the defender records changed, 48 actions matched, 47 also matched the recipient, 45 also matched aim and swing and 24 also matched the full candidate list.

The six rows below are the switches from the [timing study](../windows/README.md).
The first five replaced a carry in that comparison.
The last replaced a pass to Away 7.
The last two columns count only the initial choice on the full glance path.
Times are milliseconds since the decision to receive.

| Opening | Press | Player | Choice time | Defender records only | Full glance | Request | Strike |
|---|---:|---|---:|---|---|---:|---:|
| 78700000 | 0.64 | Away 7 | 1000 | Away 8 | Away 8 | 1100 | None |
| 78700003 | 0.64 | Away 6 | 900 | Away 5 | Away 5 | None | None |
| 78700004 | 0.86 | Home 8 | 950 | Home 6 | Home 6 | 1350 | 1409.335 |
| 78700005 | 0.64 | Away 4 | 950 | Away 9 | Away 9 | 1500 | 1799.076 |
| 78700005 | 0.64 | Away 6 | 700 | Away 10 | Away 10 | 1350 | 1719.842 |
| 78700007 | 0.86 | Away 8 | 850 | Carry | Away 9 | None | None |

All five added passes appeared on the full path.
Four led to a positive swing request and three reached a strike under that same choice.
In the first row a request gave way to three carrying decisions before a whistle.
In the second the player reconsidered without asking to swing for that pass.
In the last row the full glance produced a different pass and both players eventually struck a carry.

The only lost pass strike came elsewhere.
At 78700003, press 0.86, Home 4 decided to receive on tick 860.
Both chose a carry on tick 876.
On tick 883 the usual player chose Home 5 while the other chose another carry.

## Include missed passes when comparing requests

Both players asked for a pass in 19 of 90 situations.
The first positive pass request was simultaneous in 17, earlier with a glance in one and later in one.
In opening 78700001 at press 0.86, Away 9 asked to pass at 900 ms with the usual gaze and at 2650 ms with a glance.
Neither path produced a qualifying pass strike.
Three other situations gained a request, four lost one and 64 had none in either version.
These counts cover all windows including the one with differing earlier intentions.

## Keep the original plan separate from its replacements

| Press | Gaze | Situations | Multiple choices | Pass first | Requested that pass | Struck on that choice | Pass after a carry |
|---|---|---:|---:|---:|---:|---:|---:|
| 0.64 | Usual | 52 | 15 | 6 | 4 | 4 | 7 |
| 0.64 | Glance | 52 | 13 | 10 | 7 | 6 | 6 |
| 0.86 | Usual | 38 | 15 | 9 | 6 | 4 | 3 |
| 0.86 | Glance | 38 | 14 | 10 | 5 | 5 | 2 |

On 19 pass strikes the player was still acting on the initial choice.
Another 18 followed an initial carry.
Eight of these 37 strikes had an earlier positive request before the final run of requests.
In six cases a carry request preceded a pause.
In two cases the player chose the same passing target again during a continuous request.

Those two cases were both paths for Home 8 in opening 78700004 at press 0.64, starting at tick 778.
The player requested a pass to Home 7 on tick 827 and chose Home 7 again on tick 837.
The aim and requested speed changed while the foot was already moving at 10.833 m/s.
Contact came 25.021 ms later.
Attribution here identifies the active command.
It cannot assign the entire impulse to the latest choice.

## Verification and limits

The [protocol](protocol.md) uses the original fixture, private views and command clock.
The [observer](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/execution/trace.ts) reproduces each receiver on copied inputs from kickoff and checks its view and command against the actual branch.
A new kick gets a new identity even if the player selects the same teammate again.
The [native ranking](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/choice/rank.ts) recovers the intended teammate from the chosen option.
A contact delivered on the next observation belongs to the preceding [physical interval](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/engine.ts#L119-L158).
The [link](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/execution/link.ts) keeps other actions, interventions, simultaneous contacts, stoppages and timeouts separate.

The ordinary paths matched all 32 original match digests.
Both branches matched the saved event batches, pass requests and outcomes.
The pilot did not store every later physical state, intended teammate or boot speed.
The replay reconstructs those from the pinned controllers and engine.
The [summary](results.json) retains each opening and pressing level.
The comparison by intended teammate is descriptive and selects pairs using an outcome of play.
It cannot establish a causal effect of turning earlier and does not test later changes to receiving distance, defending or contact order.

## Reproduce

Start with the [pilot trace and pinned revisions](../README.md).
From the repository root, fetch the audit revision if missing.
Replace PATH/TO with the pilot output folder.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin f537ad3964c8c763c61fce10dc5d1fd4c433aeed
bash research/intelligence/stopping/receiving-glance/reproduce.sh --execution PATH/TO/openings.jsonl
```

Open `report.html` to select each original or replacement choice.
The command also writes `contact.json` and the complete choice and request records in `execution.json`.
The latter has SHA-256 `82d539a5ebfe36de6b4ca42d790f32bed77e8a5192282029ca3ba400b7b1f857`.

One low-priority worker on macOS arm64 replayed the same development openings 78700000 through 78700007.
The first opening took 21.72 s using 21.22 CPU seconds.
All 32 original paths and 90 receiver branches took 147.00 s using 141.23 CPU seconds for this audit alone.
The full command, including checks of all earlier comparisons, took 209.21 s using 204.99 CPU seconds.
All ten data files matched byte for byte.
No new fixture, training, validation, reserved opening or controller selection was used.

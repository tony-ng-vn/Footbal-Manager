# What did the extra sightings change in play?

**Seeing the same opponent sooner left every measured pass time unchanged.**
We withheld 598 early updates across 54 approaches while the receiver kept looking.
All 137 affected opponents came back into view.
The receiver made the same movement commands and kick choices.
In all 17 approaches with a pass request, the first request matched in time and intended teammate.
The same was true for all 15 strikes.

One different kind of sighting mattered.
The early glance showed an opponent that the waiting player missed throughout the comparison window.
Withholding just that player's five updates changed the first choice, the target and the strike time.
Neither pass led to a direct reception.

## Keep the glance and change the information

The [sighting review](../sightings/README.md) compared players' records at a shared decision.
A difference could disappear from a record after influencing movement.
This [live test](protocol.md) replays from kickoff with the receiver free to respond.
Only updates to that receiver's private runner memory can be withheld.
The same physical opponent can still block the view of other players and the ball.
A remembered player remains in memory until the usual expiry.
A subsequent update has to be visible in the new play.

We used the same 90 receiver approaches from 32 fixed one-minute fixtures.
Every approach had an unmodified early-glance control.
We replayed 54 with earlier updates withheld and 24 with exclusive updates withheld.
The seven approaches with both types also received a joint removal, for 85 distinct replays.
The remaining 19 had no qualifying update.
A missing comparison reuses the matching controller output.
Each rival counts separately for each approach.
The two group comparisons withheld 598 and 133 actual updates.
The combined rule covers 731 updates, reusing the single removals when only one group was present.
Counting the seven extra joint replays separately gives 819 recorded omissions.

| Updates withheld | Press | Approaches | Rivals | Updates | Seen again | Paired requests | Paired strikes |
|---|---:|---:|---:|---:|---:|---:|---:|
| Seen sooner | 0.64 | 34 | 86 | 383 | 86 | 10 | 9 |
| Seen sooner | 0.86 | 20 | 51 | 215 | 51 | 7 | 6 |
| Early only | 0.64 | 15 | 27 | 90 | 11 | 4 | 4 |
| Early only | 0.86 | 9 | 14 | 43 | 3 | 0 | 0 |

Seen sooner means the same initially hidden opponent came into view on both paths, first with the early glance.
Withhold updates until the first tick when the waiting player saw that opponent.
Early only means the waiting player never saw that opponent by the [common observation limit](../sightings/protocol.md).
Withhold those updates through that limit.
An early-only rival can still appear later.
The original early and waiting paths define both groups.
The live comparisons here keep the early glance and vary only the updates available to that receiver.
No waiting observation is inserted.

Across all 90 opportunities, the same 22 had a request, 19 had a strike and one had a direct reception under every removal rule.
Cases 8, 19 and 63 requested a pass without striking.
A direct reception requires an uninterrupted teammate touch at least two metres away and control within two seconds of the strike.
Removing exclusive updates changed movement in five approaches and the first kick in one.
The joint comparison gave the same counts.
No opponent records differed at the last shared live view after removing just earlier updates.
After removing exclusive updates, 15 approaches retained a difference in presence or age.
There were no further differences in estimated velocity at equal age.
The comparison ends at the first movement split or the last shared live command, whichever comes first.

## Why one pass left 669.764 ms sooner

In situation 57, Away 6 started receiving at tick 357 on opening 78700005 with press 0.64.
The early glance showed Home 10 at 200, 250, 300, 350 and 400 ms.
Home 10 was an opponent.
Away 10 and Away 11 were both eligible teammates.

| Observations retained | First choice at 700 ms | First pass request | Pass strike | Intended teammate |
|---|---|---:|---:|---|
| All | Pass | 1,350 ms | 1,719.842 ms | Away 10 |
| Withhold earlier updates of four rivals | Pass | 1,350 ms | 1,719.842 ms | Away 10 |
| Withhold the five updates of Home 10 | Carry | 2,100 ms | 2,389.606 ms | Away 11 |
| Withhold both groups | Carry | 2,100 ms | 2,389.606 ms | Away 11 |

The movement commands first differed at 1,150 ms.
After the five updates were withheld, Home 10 next became visible at 1,250 ms.
Away 6 chose the pass to Away 11 at 1,600 ms.
The recorded kick choices, positive swing requests and event record matched the [waiting replay](../delay/README.md).
A 750 ms earlier request and 80.236 ms longer from request to contact explain the strike difference.
This case changed the decision before it changed movement.

In situation 59, the receiver lost Away 9 as an eligible option after removing exclusive observations.
The chosen carry, aim and swing stayed the same.
A lost option need not change the action.

## Limits

These are retrospective removals on eight previously inspected openings against one unfamiliar squad.
The intervention schedules depend on future times from the original waiting replay and cannot be used by a live controller.
Repeated observations, sides and approaches from one opening are related.
High pressure had paired strikes in five openings, below the original minimum of six.
Only one direct reception was available, outside the 54 approaches with earlier sightings.
The absence of a measured gain here leaves open whether other opponents or later decisions would respond differently.
Keep the current controller.

## Reproduce

Start with the [pilot](../README.md#scope-and-replay) and [sighting replay](../sightings/README.md#reproduce).
Use the printed sighting folder containing `approaches.json` and `sightings.json`.
Fetch the measurement revision only if missing.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin ea5eb203b627e33fe6c20a548bc87abe5b7f1e3d
bash research/intelligence/stopping/receiving-glance/reproduce.sh --omissions PATH/TO/SIGHTING_RUN
```

Open `report.html` and switch between the three removal rules.
The timelines distinguish an initial choice, an actual request to swing and the ball leaving the boot.
Expand the final commands to compare aim and eligible teammates.
The [published counts](results.json) use `parent` for the removal and `glance` for the unchanged receiver.
The `relevant` counts include only approaches with the selected group and `all` includes those without one.
The `both` group applies both rules everywhere, reusing single removals outside the seven overlaps.

The command first checks the original input hashes.
It verifies commands, physical inputs and event order through each first movement change.
An independent native sensor checks visibility and the estimates left by withheld updates.
The observer reproduces active decisions on copies of the same inputs.
No filter extended past an early close.
The resulting `removals.json` SHA-256 is `42b3fa4c98f7035847b3cc067b5bf22544f161436c8cf7c73478763efa19ed90`.

One low-priority worker on macOS arm64 used development openings 78700000 through 78700007.
The first opening took 21.64 s using 21.52 CPU seconds.
All eight took 187.70 s using 169.79 CPU seconds.
A clean run including 65 tests and the offline report took 148.54 s using 147.32 CPU seconds.
Both outputs and the HTML matched the original run byte for byte.
No new openings, gameplay changes, training or controller selection were involved.
The match and receiver remain at 356cf8e and 4d02730.
Current full-match interception, defending and shooting differ.

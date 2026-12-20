# Can memory rescue repeated updates?

A passer who kept its history received one more ball than a passer who checked just once on each fresh test panel.
Remembering earlier sightings helped the repeated reader a little, but the [decision threshold](protocol.md) was a gain above one percentage point and consistent transfer.
Keep the extra memory out of this controller.

## What changed

All three versions start with the same plan and reconsider it after 250 ms.
The repeated readers can reconsider every 50 ms until the first touch.
One estimates the likely opponent response from the latest velocity change alone.
The other uses a sequence of observed changes counted in the original 4,000 training starts.
No future opponent choice appears in the decision.
The [checkpoint](history.json) and [validation](validation.json) were fixed before these [fresh results](confirmation.json).

| Panel | One update | Latest only | History | Gain over latest, percentage points (95% interval) |
| --- | ---: | ---: | ---: | ---: |
| Original mix, 4,000 | 3,343 | 3,326 | 3,344 | +0.45 (0.06 to 0.84) |
| Unfamiliar durations, 2,000 | 1,657 | 1,653 | 1,658 | +0.25 (-0.31 to 0.81) |

History changed 512 physical contacts against the latest reader in the first panel.
It won 41 receptions and lost 23.
Against the single update it won 22 and lost 21.
The corresponding clean counts were 2,643 with history, 2,650 with latest and 2,644 with one update.
All versions still reuse an opening forecast after later movement, which can misvalue a change of mind.

## Did a useful cue arrive too late?

In a [pilot](late.json) of 200 new openings crossed with five responses each, another command at 300 ms could still alter 605 of 1,000 contacts.
With knowledge of the outcomes, choosing a common third command per observable 250 ms history could reach 871 receptions, up from 795 for keeping the plan.
Allowing that choice to depend on later sightings still reached 871.
At 450 ms only 250 contacts could change, and extra information raised the bound from 812 to 813.
These are in-sample best choices across five commands on repeated openings.
They bound opportunity within this pilot and are unavailable to a real player.

## How long should a delivery count?

Rescoring the [exposed primary games](delivery.json) revealed a reversal.
Within two seconds of the kick the update won 61 but lost 96 against the opening plan, for 5,437 versus 5,472 receptions.
By three seconds it gained 27.
By the original six-second trial limit, measured from the start of the approach, it gained 76.
Repeated updates changed requested movement more than once on 1,137 of 8,000 starts.
No deadline changed what the players did.
Count rapid uncontested control and later recoveries separately in continuous matches.

## Reproduce

Use Bash at the repository root with Node 24 or newer.
The saved count table makes fresh replay independent of retraining.
The confirmation runs 18,000 physical attempts on a single Node worker.

```bash
source cloud/env.sh
dir=research/intelligence/experiment-003/revision
node --test "$dir/history.test.ts"
node "$dir/measure.ts" confirm 83b4e103fbaf99a440e80a73391af4e5fb76623e3989795d37ba1557853a2d3a | cmp - "$dir/confirmation.json"
node "$dir/late.ts" | cmp - "$dir/late.json"
node "$dir/delivery.ts" | cmp - "$dir/delivery.json"
```

To refit from scratch, generate training data as in the [approach study](../adaptation/README.md), then compare the table and validation output.

```bash
node "$dir/measure.ts" fit | cmp - "$dir/validation.json"
cmp artifacts/experiment-003/history.json "$dir/history.json"
```

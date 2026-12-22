# A low foot can miss the middle of a real step

A viewer can see where the boot is.
A height test alone is a poor measure of how much weight it is taking.

## Measured check

I used the vertical heel and three toe markers and the corresponding ground forces in [one public OpenSim running example](https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Pipelines/Hamner).
The files have 600 matching timestamps at 60 samples per second, with no clock difference.
The force file declares 901 rows, contains 601, and ends one sample after the markers.
The setup files map each leg and end the movement at 9.983 s.
The centre of pressure was nearer the assigned foot on 183 of 188 firm single-support samples in the second five seconds.
Swapping the labels dropped the overlap of low and loaded frames from 0.620 to zero.
Lagging the force by nine frames dropped the overlap from 0.609 to 0.213 on the same shorter clock.

I set each marker's reference low from its own first five seconds, then left it alone.
In the second five seconds at least one marker was within 3 mm of or below that low on 163 of 600 foot samples.
At a vertical threshold of 50 N, 145 were loaded and 18 were false alarms.
Another 71 loaded samples were missed, representing 33.33 percent of the summed vertical force above the threshold, before rounding.
The right foot missed 33 of 104 and the left missed 38 of 112.
Thresholds from 20 to 200 N left the missed force share between 33 and 34 percent.
These are repeated samples of one runner, with no claim of independence.

Every one of the 14 complete loaded steps overlapped two low intervals, interrupted by 3 to 5 samples, or 50 to 83 ms.
This makes a single onset and departure impossible under the frozen one-to-one scoring rule.
Counting the two intervals as two actual steps would double the number.
Grouping them after using the force to tell us which two belong together would leak the answer.

The larger band actively challenges this conclusion.
At 10 mm the proxy found 215 of 216 loaded samples, missed 0.55 percent of the loaded force and gave 32 false alarms.
Twelve of 14 steps matched one complete interval each.
All 12 started one to three samples before the load threshold and ended on its departure sample.
One other step still split and the last low interval ran into the clip boundary.
The wider band is a reasonable event cue in this example, with errors of its own.
It cannot give the force on a particular foot.

## What to use in the lab

Track the visible distance to the turf, travel while planted and actual load independently.
A stationary plant target cannot certify the weight transfer in a kick.
Use the visible boot for sliding checks and the measured force on a simulated foot when available for support.
Keep load unknown when the controller supplies poses alone.
The marker heights are relative to the runner's own movements and have no direct conversion to a millimetre clearance in the footballer mesh.
This test covers running, without ball contact, footwear geometry calibration or a measured soccer kick.

## Reproduce

[Predeclared plan](force-plan.md), [pinned objects](force-source.json), [test and input checks](force-controls.mjs), [analysis](force-metrics.mjs), [full counts](force-summary.json), [independent intervals](force-diagnostic.json).
Run these in the receipts folder using Node 24 with network access.
Both check the original file digests, use the inputs in memory and leave the evidence intact.

```sh
node force-run.mjs --verify
node force-compare.mjs
```

The [second calculation](force-compare.mjs) reads fixed labelled columns directly, locates runs as bit strings and confirms the four side-by-band tables.
The extra interval grouping is descriptive only.
No raw movement files are distributed here.

# Can #8 anticipate where the defender will be?

## What one sighting already tells us

The [six inputs](../../../src/pass-model.ts) describe pass length, approach distance and #3's position and velocity along and across the passing lane. Exact velocity is a strong cue. A defender 2.21 m from the lane moving toward it at 3.43 m/s will cross in about 0.64 s **if that velocity holds**. A single snapshot already supports that estimate. It cannot reveal when the defender will brake. The [stopping policy](../../../src/stopping.ts) also knows how much decision time remains.

## A measured ambiguity

I replayed pilot seed **100027** twice, changing only how long #3 must continue the initial run. Each column represents the time #8 starts approaching the ball. Physical contact comes about 0.31 s later.

| Hidden run duration | Start immediately | Start after 100 ms | Each later start through 1 s |
|---|---|---|---|
| 0.2 s | #7 controls | Deflection, loose | No reception |
| 0.8 s | Deflection, loose | #7 controls | #7 controls |

With #8 holding, the inputs match exactly at 0, 100 and 200 ms. At 300 ms the sightings first differ. By then the only successful start against the short run has passed. Even perfect memory of those sightings could not guarantee both receptions. This example was selected for its contrast. It cannot establish how often that conflict occurs.

## What prior work suggests

[Shaw's pitch-control code](https://github.com/Friends-of-Tracking-Data-FoTD/LaurieOnTracking/blob/7ed3ff857940d3f4611be55f3c08c79525c32171/Metrica_PitchControl.py#L153-L163) projects current velocity over a reaction interval before estimating time to a target. [Park et al.'s Diffoot](https://github.com/minsuh99/Diffoot/blob/f8be08203a038c5aa88c35868126ad56de858911/models/Diffoot.py#L92-L143) samples multiple future trajectories from the same football context. These are code references. Neither validates our simulated defender.

## Proposed test

A defender who brakes just before the lane or overruns it may miss the pass either way. Averaging those positions could place the defender directly in the lane. Estimate the chance of interception across possible runs instead. Compare constant velocity, one sighting and two sightings at identical deadlines, keeping the hidden clock out of inference. Test forecast calibration and actual reception separately. A repeated decision that improves reception alone does not establish that the network learned a trajectory forecast.

## How much can another look buy?

For each of 400 pilot starts (100000–100399), replay all five run durations and all eleven start times. The [hindsight bounds](ceiling.ts) count receptions across 2,000 runs sharing 400 geometries. The opening bound picks one start time per geometry. The observable bound lets decisions diverge only after #8 sees different inputs and remembers every sighting. The omniscient bound picks separately for each hidden run from the outset.

| Reception criterion | Opening | Observable | Omniscient |
|---|---:|---:|---:|
| #7 gains control | 1,463 | 1,470 | 1,544 |
| #7 gains control without a defender touch | 1,266 | 1,266 | 1,341 |

These are limits under equal weighting, with perfect knowledge of the outcomes available for planning. Actual policies must learn from other starts. Waiting even 100 ms made 157 of 1,389 immediate successes unreachable at any later slot.

Inspect close passes before inferring anticipation. On seed 100262 with no prior run commitment, starting at 100 ms gives a clean reception but the ball passes about 17 cm from #3's centre, estimated between replay frames. A single simulated boot cannot distinguish a ball between the legs from a missed leg contact. Starting immediately also works.

The [larger matched check](README.md#why-more-looks-helped-so-little) found 14 extra potential receptions from new information among 4,000 trials and zero extra clean receptions. A useful next test would start observation earlier, while #8 is still moving into the decision. Measure the same bounds before spending more time on model training. Further learning matters only if the visible evidence arrives while a good action is still possible.

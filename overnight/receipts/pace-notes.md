# Off the ball, the visible problem is repeated starts and returns

The player in the 83167 example graduates from supporting to running back toward the space he just left, despite no nearby attacker.
Damping his rotation kept the 171-degree reversal.
The comparable tape and fixed-target control isolate an aim change in that example.
The wider data describe a movement pattern.
They do not establish one decision cause across every reversal.

We checked one-second and two-second paths on six pre-existing simulated games and [two anonymous Metrica Sports games](https://github.com/metrica-sports/sample-data).
Inputs were matched to the original audit digests.
Both one-second displacements averaging 3 to under 5 m/s and a turn of 60 degrees or more reproduce 2,959/10,454 for simulations and 19/11,516 for tracking.
This portion reproduces the original analysis.

## An independent way to fail

Start in the same speed band, with the ball over 5 m away and other outfield players at least 3 m away throughout the sampled positions.
Leave the second speed open.
A return travels at least a metre back along the original line in the next second.
A player can continue, stop or move across without counting as a return.

- The original simulation returns on 5,809/39,167 windows across the six games.
  With ends reversed it is 5,616/38,242.
  With plans exchanged it is 5,863/38,491.
- The two tracked matches give 2/16,325.
  Looking only at disjoint even-second windows gives 2,868/19,457 in simulation and 1/8,214 in tracking.
- With all three sampled distances over 12 m from the ball, simulation still returns on 4,246/29,458.
  Tracking gives 2/12,423.
  A far-away player can still have a valid reason to retreat.
- The simulated players in the main isolation mask cover under a metre in the first second on 50,313/185,213 windows, compared with 10,921/70,814.
  They cover at least 5.5 m on 9,151 versus 1,429 windows in those same groups.
  Both very slow and fast movements are more common in this simulated sample.
  Lowering the speed ceiling alone would miss this.

## Try to defeat the comparison

A severe five-second smoothing filter can make the one-second test appear perfect.
A second pass of a quarter-half-quarter filter on 1 Hz samples yields 0/18,519 returns in simulated positions.
Only 7,506 of the 38,458 original entrances on common time support remain eligible at the same time.
This is a selection effect as well as a change to the trajectory.
That smooth picture cannot pass a movement test by itself.

Over consecutive two-second legs, require a return at an average of at least 1 m/s.
The unfiltered result is 3,917/15,160 in simulation and 102/11,074 tracked.
The same two heavy filtering passes give 407/7,377 versus 8/9,358.
There is a gap on that longer measurement even under this artificial filter.
The filter is a stress test and does not recover the provider's internal processing.

These are overlapping measurements with different matches, observation methods and event coverage.
Neither dataset establishes a population norm.
Do not promise a thousandfold change, treat all retreats as wrong or tune a controller to a sample frequency.
Measure the ability to stay available and still cover a genuine loss on an unchanged starting situation.
Retain the number of eligible situations and what the runner actually did after the change.

The scripts are pace.py, pace-test.py and pace-pressure.py.
Run the test first in the existing research Python environment.
From a new sibling of receipts with copies of the scripts, run `python -B pace.py tracked base flip swap` and `python -B pace-pressure.py`.
They require the exact earlier audit archive, the four local CSVs in validation/inputs.sha256 and the upstream directory layout.
No additional tracking files are included in the game.

# Can a passer under pressure find a long outlet?

**Yes, in one 11v11 opening.**
At 13.90 s on development seed 783101, away-6 saw home-9 just 0.652 m from the ball.
The first aim was 31.74 m away.
The player struck the ball at 14.268 s.
Away-10 touched the ball 13.31 m from the strike at 15.610 s and established control at 15.908 s.
The passer's explanation named away-11 in all eight decisions from 13.90 through 14.25 s.
A different teammate received it.
We retain the explanations for inspection and use only physical events for scoring.
The intent has no separate recipient field.

The [protocol](protocol.md) distinguishes a request, a kick, first contact and direct control.
A one-tick swing delay did not improve long receptions in a separate controlled comparison.
Keep the gameplay controller unchanged.

## Supplied minute

The [recording](https://github.com/tony-ng-vn/Footbal-Manager/tree/95fe0836eb9194ff941a1879139892b937703212) has 38 fresh open-play pass requests.
There are 58 frames with a long pressured request but only four qualifying starts.
None produced a pass strike by that player within one second.

| Start in seconds | Player | Aim in m | Pressure | Strongest rival sighting age in seconds | First interruption within one second |
|---:|---|---:|---:|---:|---|
| 27.10 | home-5 | 15.62 | 0.606 | 0 | away-7 controlled at 27.625 s. |
| 28.40 | home-10 | 13.94 | 0.369 | 0.10 | None. |
| 30.35 | home-10 | 13.64 | 0.772 | 0 | away-7 struck a carry at 30.606 s. |
| 58.90 | home-5 | 15.38 | 0.622 | 0 | away-9 struck a carry at 59.763 s. |

The final request has only 1.10 s of follow-up.
The first has a separate [boot clearance check](https://github.com/tony-ng-vn/Footbal-Manager/blob/18d3067ce4c27a1a65e1338300352cefdef3b013/research/contact/eleven.md#autonomous-recording-separate-evidence).
Pressure uses the strongest private rival estimate, discounted by its distance from the observed ball and the age of the sighting.

Two other open-play strikes reached teammates after 15.21 and 15.20 m of displacement.
The first, at 38.875 s, followed a carry with swing remaining.
The second, at 42.387 s, began with a 6.17 m aim.
Neither led to direct control, and the 13.72 m kickoff was a restart.

## Four separate 11v11 openings

The [11v11 source](https://github.com/tony-ng-vn/Footbal-Manager/tree/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e) uses body-facing vision and has no offside yet.
We ran the first 60 seconds with and without recording private observations.
All samples were identical between the two runs of each seed.
Replaying each individual sensor from kickoff reproduced the [audited fields](openings.ts) of all 105,688 observations, including rival tracks, sighting ages, observed ball motion and proposed kicks.
The comparison excludes contact memory, cosmetic speed and reason text.

| Seed | Fresh pass starts | Qualifying starts | Starts followed by a pass strike | Distinct pass strikes | Long direct receptions |
|---|---:|---:|---:|---:|---:|
| 783100 | 52 | 6 | 2 | 2 | 0 |
| 783101 | 54 | 12 | 3 | 3 | 1 |
| 783102 | 38 | 5 | 0 | 0 | 0 |
| 783103 | 54 | 21 | 4 | 3 | 0 |

Seed 783101 ends before the 59.35 s request can be judged.
On 783103 the starts at 5.85 and 6.50 s both precede the strike at 6.646 s.
These windows overlap, so the 44 requests are not independent attempts.
The [match interface](https://github.com/tony-ng-vn/Footbal-Manager/blob/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e/src/eleven/match.ts) exposes a post-decision observer only.
Testing a changed release in the full match remains pending a supported input from the integration owner.

## What changed when the swing started 50 ms later?

All 1,536 [three-player openings](controlled.ts) on the regulation pitch qualified.
First physical contact stayed at the same instant in every pair.
The delay changed 288 powered strikes into unpowered touches by the same passer.
In the 1,112 pairs with a qualifying pass strike on both sides, the strike times matched.
The delay reduced ball exit speed in 264 of those pairs and left it unchanged in 848.
Neither choice produced a qualifying strike in the other 136 pairs.

| Measure | Start now | Wait one tick |
|---|---:|---:|
| Pass strikes within the one-second window | 1,400 | 1,112 |
| First teammate touches beyond 13 m | 606 | 510 |
| Such touches within two seconds of the strike | 558 | 510 |
| Long direct receptions within two seconds | 0 | 0 |
| Uninterrupted long receptions observed later | 2 | 0 |

There were no rescues or losses of long direct receptions.
The two late controls occurred 2.73 and 2.70 s after the strike.
The three-second recording limits what we can say about later play.
Swapping teams and shirt numbers preserved every measured row.

All 96 lost long first touches came from the 264 pairs with a slower exit at the same strike time.
For example, in the 18 m lane at -0.55 radians the passer started at rest 0.78 m behind the ball.
The defender also started at rest, at -2.65 m across the lane.
Both kicks left at 0.262256 s.
Waiting reduced exit speed from 15.40 to 14.08 m/s and shortened the first touch displacement from 13.46 to 12.89 m.
Even the longer pass only reached control 2.73 s after the strike.
The [motor](https://github.com/tony-ng-vn/Footbal-Manager/blob/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e/src/small-match/movement.ts) can keep moving a boot as it prepares the swing.
Waiting to start the swing therefore need not add any time before contact.
These controlled cases cannot estimate the effect of earlier defender information in match play.

## Reproduce

Use Bash, Git, Node 24 and shasum from the project root.
If the two pinned commits are missing, fetch them without changing branches.

```sh
git fetch --no-tags --no-write-fetch-head --no-recurse-submodules --refmap= origin \
  7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e 95fe0836eb9194ff941a1879139892b937703212
bash research/intelligence/outlet/reproduce.sh
```

The [script](reproduce.sh) exports the inspected engine and reads only the compressed minute from the evidence commit.
It runs eleven tests, then verifies [four hashes](sha256.txt) in a new directory under artifacts.
Use proof.json for the supplied minute, openings.json for the four development seeds and controlled.json for each pair.
The controlled continuation uses seed field zero with no random draw.
One low-priority worker took 20.21 s for a clean replay on Apple M4 Pro with Node 24.13.0.
There was no training or change to gameplay.

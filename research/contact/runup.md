# Can the run-up supply missing speed?

**A faster approach helps when there is room. It can also take the player past the ball. Keep this experimental.** These are controlled drills on a 105 × 68 m pitch. No autonomous 11v11 opening, model training or change to match code.

## A controlled comparison

The [forward stroke](feasibility.md) can add at most 7.557 m/s relative to the runner while leaving room to stop on a miss. For a faster request, estimate how far ahead to steer to preserve the difference $v$. Invert the existing braking limits to get the larger of $v$ times approach time and $v^2/(2\times0.8\times a)$, where $a$ is the motor's acceleration limit. The requested stance still guides the swing. The motor only sees its own body, gait memory and current request. All experimental impacts use the actual swept velocity. The original solver, support and aiming conditions still decide which contacts receive power.

Start 2.5 m behind a stationary ball, approaching at 2 m/s. Make the same request at 0.05, 0.20, 0.40 or 0.55 s with zero or ±6° of late turn. Compare 7, 9 and 12 m/s requests, 12 starts each. Speeds below are medians **among powered first contacts**. The angle is the largest deviation of the outgoing ball from the requested heading. Count all 36 central starts, including failures.

| Change | Powered first | Ball speed for 12 m/s request | Worst angle, all strengths |
|---|---:|---:|---:|
| Original, uses prepared speed | 36 | 16.17 m/s | 12.70° |
| `follow`, actual stroke | 36 | 7.43 m/s | 15.11° |
| `run-ahead`, add steering distance | 21 | 0 of 12 powered | 17.65° |
| `run-ready`, also require positive extension capacity | 24 | 0 of 12 powered | 17.65° |
| `run-distance`, cap extension at remaining forward distance | 30 | 8.79 m/s, 6 of 12 | 17.61° |
| `run-windup`, also reserve travel during remaining preparation | 36 | 10.82 m/s | 17.87° |
| `run-line`, extend along the existing approach | 36 | 11.01 m/s | 15.04° |

With unrestricted extension six contacts landed in flight, six in the backswing and three on the return. In the straight 9 m/s request at 0.4 s, a fading reserve of 1 m/s started a drive at 0.55 s while the runner was moving at 2.81 m/s. The leg could not actually extend. Waiting until the reserve exceeded forward speed changed a returning touch at 0.640197 s into a drive at 0.666858 s. The newer steering rules prevented this exact failure even without the additional check on these 108 starts.

**Offsets.** The original missed all 72. Every stroke arm missed 60. Twelve 0.25 m offsets with a turn toward the ball produced a passive brush. The boot actually crossed the contact radius. No powered or 1.5 m offset hits. A longer reach changed play.

## Frozen comparison on new approaches

Freeze `run-line`. Try 18 combinations of initial pace (0.7, 3.2, 4.6 m/s), request (8.1, 10.5, 11.75 m/s) and onset (0.1, 0.35 s), each along three directions. These are correlated repeats. All three conditions powered 54 central attempts and missed 108 perpendicular offsets. The smallest retained endpoint margins at 0.28 and 1.5 m in the new arm were +70 and +1290 mm.

| Example at 3.2 m/s, +23°, 10.5 m/s request at 0.1 s | Impact | Root along run | Boot travel | Solver used | Ball exit |
|---|---:|---:|---:|---:|---:|
| Original | 0.694639 s | 0.445 | 0.445 | 10.500 | 14.782 |
| Follow | 0.558925 s | 1.100 | 5.698 | 5.698 | 8.021 |
| Run along the line | 0.471008 s | 2.641 | 8.322 | 8.322 | 11.716 |

All speeds are m/s. The median paired gain over `follow` was 1.888 m/s across the 54 strikes. Actual boot travel and solver speed agreed on all 54. But one approach, in all three rotations, took the root 40 mm past the initial ball location. Later speed back toward the requested stance reached 1.604 m/s. The original stayed behind it. A planted gait flag cannot prove a stable ankle.

## Real decisions, still drills

Reuse the [receiving comparison](receiving.md) with the independent decision makers free to update their plans. Up to three players make football decisions. Others move on fixed orders. Control here requires a recorded control event within half a second, with no intervening contact for a clean receipt. Count each start once. Check the rotated version separately.

| Layout | Original pass / clean | Follow pass / clean | Run along line pass / clean |
|---|---:|---:|---:|
| 31 open starts, 3 players | 31 / 6 | 29 / 4 | 26 / 7 |
| Same starts, 22 players | 18 / 3 | 15 / 2 | 21 / 10 |
| 24 mixed pressure starts, 3 players | 9 / 1 | 8 / 4 | 8 / 3 |
| Same starts, 22 players | 2 / 2 | 2 / 1 | 2 / 2 |

The 22-player results include changed choices. Replaying the same orders on 3 and 22 preserved all physical paths of the three participants and impulse order. The open layout lost five first passes in the smaller group. In the larger group the worst change in receiving boot velocity rose from 2.47 to 4.86 m/s. At varied start 6, tick 32, 80 ms after receiving, a change from chasing to supporting reversed the turn rate from +6 to −6 rad/s in one step. There was no swing or recoil at that step.

## Cost and repeatability

One low-priority Node 24.22.3 process at a time on one logical CPU. Two processes per arm in reversed order, four warm-up batches then twenty batches of four plays per process. CPU ms per simulated second for 22, median and 95th percentile from 40 batches. Includes physics, fixed requests and frame collection. Excludes the recorder, graphics and team decisions. Replays in each condition matched across repetitions. The two conditions intentionally differ on powered actions.

| Exercise | Original | Run along line |
|---|---:|---:|
| Pass | 3.49 / 9.74 | 2.88 / 6.40 |
| High power | 2.68 / 5.05 | 2.60 / 5.86 |
| Continuous pressure | 6.34 / 14.16 | 6.42 / 14.42 |

Timings overlap. No speedup claim. Compare the two active players through the first whistle and the full 22 with reversed storage order through the end. In the original 12 m/s test the same goal at 1.354713 s assigned a different kickoff taker at tick 28 when the roster grew.

```bash
source cloud/env.sh
rev=cb8280cc06d11a269ae0973588fc1992c7a9c3c9
mkdir -p artifacts/contact
d=$(mktemp -d artifacts/contact/approach-XXXXXX)
git archive "$rev" src package.json public/motion/actions.bin | tar x -C "$d"
mkdir -p "$d/research/contact"
cp research/contact/*.{mjs,ts} "$d/research/contact/"
(
  set -e
  cd "$d"
  for m in original follow run-ahead run-ready run-distance run-windup run-line; do
    nice -n 16 node --single-threaded research/contact/trial.mjs "$m" --goals
    nice -n 16 node --single-threaded research/contact/approaches.mjs "$m" turn
  done
  for m in original follow run-line; do
    nice -n 16 node --single-threaded research/contact/approaches.mjs "$m" pace
  done
  for m in control follow run-line; do
    for set in initial varied challenge; do
      nice -n 16 node --single-threaded research/contact/receipt.mjs "$set" "$m" --save
    done
  done
  for m in original run-line run-line original; do
    nice -n 16 taskset -c 2 node --single-threaded research/contact/cost.mjs "$m" --regulation
  done
)
```

Use an available logical CPU in place of 2 if needed. The motion trials use seed 2 for the paired approaches, receipts and timings. The existing nine goal controls in `trial.mjs` use 42. No player in a drill receives the result of another condition.

## A second request during recovery

In varied start 5 the first request withdrew at tick 2. A new one arrived at tick 5 while the foot was still returning. The original **trial stroke** only checked for a released command at the end of recovery. It could stay in return forever under a sustained new request. Gameplay uses a different leg.

The `run-rearm` comparison remembers that the command and the published swing were both zero at the same step. This is the same condition that clears the solver's spent flag. It finishes returning to a stop, then lets the motor respond to the current request. It never queues a kick, reads the ball or clears the solver flag itself.

Use the earlier export commands with [67214bd](https://github.com/tony-ng-vn/Footbal-Manager/tree/67214bdfc6ba97abb3228bc6788db5d420fa7cd2) and run these commands inside the export. Its motor and contact sources match the earlier engine.

```bash
for m in run-line run-rearm; do
  nice -n 16 node --single-threaded research/contact/rearm.mjs "$m"
  for set in initial varied challenge moving; do
    nice -n 16 node --single-threaded research/contact/receipt.mjs "$set" "$m" --save
  done
done
nice -n 16 node --single-threaded research/contact/receipt.mjs moving control --save
```

**Controlled release.** Five requested speeds × six withdrawal times × four gaps. The 120 sustained second requests produced 64 → 120 new drive phases and 36 → 84 second powered contacts. All 36 previous second contacts repeated. The 36 remaining misses had already sent the ball away. At 7 m/s, stop at 100 ms and request again at 250 ms. The old stroke never drove forward. The new one stopped at neutral, prepared again and hit at 515.347 ms. Boot travel and response were both 6.812 m/s.

The 30 uninterrupted commands had identical results. None of 30 one-tick second requests produced a second drive. One began an incomplete draw before returning, with no change in the ball. Both displaced balls (+0.25 and +1.5 m) stayed untouched in all 180 starts. One and 22 runners matched including every ordered contact. The 270 original approach and offset cases also repeated exactly against `run-line`.

**Live decisions.** In the 22-player version of varied start 5, a passive touch at 0.677084 s became a powered pass at 0.749152 s. The teammate touched at 1.513148 s and had control at 1.716667 s. This improved clean receipts from 10 to 11 of 31. In the smaller drills two lost passes returned, with no additional clean receipts. The 24 pressure starts retained their previous counts. The sharp turn at varied start 6 remains.

On 24 new moving starts (12 open, 12 marked) the two trial summaries were byte-identical, including rotations, path hashes and order. With 22 runners the original game produced seven passes and three clean receipts, the two stroke arms six and four respectively. No evidence here of a general passing benefit from remembering a release.

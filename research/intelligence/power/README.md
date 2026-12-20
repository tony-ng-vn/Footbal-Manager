# How hard should #8 pass?

**Letting #8 choose kick strength got 161 more passes to #7 in 8,000 new plays.** The extra control helped both on longer passes and against unfamiliar defender timings. This is a trained 2v1 research controller. Match Lab and the small game do not load it.

On the old problem play, 110010, #8 still starts immediately. He requests a 10.5 m/s swing. The ball leaves the foot at 14.78 m/s instead of 12.67 m/s. It reaches #7 without touching #3. We studied this example while developing the model. All scores below use other plays.

## Same timing, different kick

#8 chooses when to start using the [existing model](../stopping/README.md). At that moment a second model picks one of three swing speeds. It knows what the passer has seen and how long he has waited. It estimates where the defender would be at the crossing if he kept moving. The [body](../experiment-003/execution/motor.ts) needs time to adjust the swing. Normal contact physics still applies.

| New plays | Always go now, normal | Learned timing, normal | Same timing, chosen strength with body limits | Saved | Lost |
|---|---:|---:|---:|---:|---:|
| [Original mix, 8,000](results/body-260000.json) | 5,724 | 5,801 | 5,962 | 296 | 135 |
| [Unfamiliar reactions, 2,000](results/body-270000.json) | 1,461 | 1,459 | 1,498 | 71 | 32 |
| [Longer passes, 2,000](results/body-280000.json) | 1,481 | 1,486 | 1,525 | 48 | 9 |

Saved and lost compare the last two columns of reception counts. On the first row, the increase was **2.01 percentage points** (paired 95% interval +1.51 to +2.52). Clean receptions increased from 5,091 to 5,298. Defender controls fell from 1,622 to 1,536. In 508 attempts the leg could not reach the requested swing speed in time. This cost seven net receptions compared with [instant preparation](results/primary.json), which reached 5,969. The [unfamiliar](results/unseen.json) and [long](results/long.json) instant checks are also available. All 12,800 validation and test choices matched the Python model.

## What happens when the player can change direction too?

We ran six already trained or fixed approaches on [the same 2,000 further plays](results/comparison.json). Each method received the same initial world and defender behavior. The independent [adjustment study](../experiment-003/adaptation/README.md) allows steering or changing the swing during an immediate approach. Its training differs too, so the comparison does not isolate steering.

| Approach | #7 controls | Clean | Direct | After #3 touches | #3 controls |
|---|---:|---:|---:|---:|---:|
| Start now | 1,412 | 1,221 | 958 | 191 | 417 |
| Learned timing | 1,427 | 1,231 | 997 | 196 | 433 |
| Timing and strength | 1,456 | 1,289 | 1,107 | 167 | 404 |
| One movement choice | 1,630 | 1,305 | 1,038 | 325 | 163 |
| Revise the choice once | 1,631 | 1,290 | 1,044 | 341 | 157 |
| Revise once, trained for clean passes | 1,587 | 1,341 | 1,085 | 246 | 229 |

Clean means #3 never touched the ball. Direct also requires #7 to touch it second and the path to stay at least 32 cm from #3's centre. That clearance check is a rough proxy with one simulated boot. The 175 net extra receptions for the one-revision controller over timing and strength break down into one extra clean reception and 174 more after defender contact. These are differences in totals, not 174 individually identified rescues. Recoveries may be valuable, but a rebound to #7 and delivering a clean pass are different skills. Keep both scores visible.

## How sensitive is a single play?

We reused the [position checks](../experiment-003/robustness/protocol.md) on 1,000 openings. Both controllers decided again from the shifted observations. Each version kept its own pair of physically identical starts, one with normal strength and one with the learned choice. No retraining.

The learned choice gained 25 passes with the original positions. Starting #3 ten centimetres to either side still gave gains of 28 and 16. Starting #8 five centimetres nearer or farther gave gains of 19 and 22. The [same openings](results/stability.json) appear in each comparison. These are sensitivity checks, not five independent samples.

The individual successes were less stable. Of 41 misses rescued by changing strength, 21 still reached #7 after both defender shifts. Only three still beat the normal kick in both versions. Some became easy enough for both kicks. This is why we judge the player on groups of plays and keep the single replay as an illustration.

## Run it

From the repository root, Node 24 can run the [comparison](compare.ts) using the committed weights without Python or practice data.

```bash
source cloud/env.sh
lab=research/intelligence/power
node "$lab/compare.ts"
node "$lab/stability.ts"
```

To reproduce training, first follow the [Python environment steps](../stopping/README.md#reproduce-the-results). Use Bash from the root.

```bash
lab=research/intelligence/power
py=research/intelligence/.venv/bin/python
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
printf '%s\n' 101000 102000 103000 104000 110000 | xargs -n 1 -P 4 node "$lab/collect.ts"
"$py" "$lab/fit.py"
cmp artifacts/power/selection.json "$lab/results/selection.json"
printf '%s\n' 260000 262000 264000 266000 270000 280000 | xargs -n 1 -P 4 node "$lab/collect.ts"
"$py" "$lab/fit.py" --test
"$py" "$lab/export.py"
cmp artifacts/power/power.json "$lab/results/power.json"
printf '%s\n' 260000 270000 280000 110000 | xargs -n 1 -P 4 node "$lab/body.ts"
```

The [protocol](protocol.md) records the development pilot and the change to the shared 7–11 m/s motor range before confirmation. Only 7.5, 9 and 10.5 m/s were available during confirmation. Reproduction writes under `artifacts/power`. It leaves the committed reader and results unchanged.

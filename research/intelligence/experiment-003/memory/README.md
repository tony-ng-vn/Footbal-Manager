# Experiment 003 C. Remembering the defender

**Keep the previous position when motion is unavailable.**
At 900 ms, two positions reduced mean error by 16.44 cm on 2,000 new starts (paired 95% interval 14.74 to 18.13 cm).
The gain was 17.13 cm on 1,000 starts with unfamiliar run lengths (14.72 to 19.55 cm).
Both cleared the [prespecified](protocol.md) 5 cm threshold.

## What #8 could know

The passer could see #3 at 0, 200 and 400 ms, depending on the method.
After 100 ms to react, every passer began the same physical approach at 500 ms.
The latest target at 900 ms was close to the mean kick at 944 ms.
The [prediction code](memory.ts) received measurements only.
The [replay](trial.ts) supplied the true future position and recorded 851 receptions on the 2,000 confirmation starts and 401 on the 1,000 transfer starts.
The forecasts never changed a pass, so reception gains remain untested.

Mean distance from the defender's recorded centre is in centimetres.
The first three columns use confirmation starts.
The last two score the same unseen timings at 900 ms, first with exact positions and then with positions rounded to 10 cm.

| Method | 500 ms | 700 ms | 900 ms | Unseen | Rounded |
|---|---:|---:|---:|---:|---:|
| Hold last position | 34.00 | 89.23 | 122.76 | 117.83 | 118.02 |
| Extrapolate two positions | 5.16 | 28.39 | 73.18 | 75.66 | 78.19 |
| Extrapolate exact velocity | 2.76 | 22.59 | 64.86 | 68.64 | 68.73 |
| Learn from one position | 10.42 | 30.69 | 49.60 | 47.43 | 47.58 |
| Learn from two positions | 4.14 | 17.42 | 33.16 | 30.30 | 32.94 |
| Learn from three positions | 3.42 | 15.10 | 29.22 | 26.70 | 35.57 |
| Learn from current position and velocity | 2.18 | 14.38 | 30.48 | 26.29 | 26.76 |
| Learn from two positions and both velocities | 1.53 | 9.66 | 22.01 | 21.32 | 29.10 |

## Limits and next test

One position with exact velocity beat two positions by 2.68 cm on confirmation and 4.00 cm on transfer.
Adding a previous full reading improved on that exact cue by 8.47 cm and 4.98 cm, narrowly missing the transfer threshold (interval 3.76 to 6.19 cm).
A third position helped by less than 4 cm and hurt by 2.63 cm with rounding.
In the 774 confirmation starts where the prior run ended before the last look, extrapolating two positions missed by 124.47 cm and holding still by 90.37 cm.
The learned two-position forecast missed by 28.14 cm there.

The two-position model's 67.04 cm radius at 900 ms covered 90.4% of confirmation targets and 92.5% of unseen targets.
At 500 ms, rounding reduced unseen coverage from 87.6% to 59.7%, so recalibrate when the sensor changes.
Even exact sightings were identical in all 200 [pilot pairs](pilot.json) with 400 and 800 ms commitments.
Their mean separation at 900 ms was 75.28 cm, implying at least 37.64 cm mean error on that equally weighted pair alone.

The two-position model stores one older point and uses 90 coefficients across three horizons.
It met the threshold with this short history, so we did not train a gated recurrent unit (GRU).
Irregular looks, persistent opponent adaptation and human perception remain untested.
Next, test whether uncertainty from two looks changes a still-feasible action against a new opponent without delaying the decision.

## Reproduce

Run from the checkout root in Bash.
The [runner](run.ts) checks existing files for exact agreement and refuses to overwrite a mismatch.
The [frozen coefficients](frozen.json) pin the protocol and source, and the [results](results.json) record their digest.

```bash
source cloud/env.sh
memory=research/intelligence/experiment-003/memory
nice -n 15 node --single-threaded --test --test-isolation=none "$memory/memory.test.ts"
run_memory_stage() {
  ~/.local/bin/agent-process run --name "fm003-c-$1" --ttl 900 -- nice -n 15 node --single-threaded "$memory/run.ts" "$@"
}
run_memory_stage pilot
run_memory_stage fit
run_memory_stage confirm edb071bca61fe55fb8144ccc508dedc5b52233084a3ee9e739068a3b2ed3ba43
```

On Node 26.15.0 on macOS arm64, the pilot, fitting with calibration, and final evaluation took 0.25, 1.28 and 0.77 wall seconds respectively.
The three stages used 2.32 CPU seconds in total and peaked at 158 MiB resident memory.
These measurements cover 8,600 simulated plays and exclude process startup and separate audits.

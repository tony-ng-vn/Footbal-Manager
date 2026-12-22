# Why did ankle pitch accelerate opposite to the request?

In the last interval before each spike, the ground supplied less pitch reaction than the controller assumed.
That shortfall was the largest negative term in the measured acceleration difference.
Motion at other joints and the floating base added to the shortfall in the ankle equation.
The motor delivered less negative torque than requested, so pitch torque clipping partly offset the difference.
This accounts for the observed motion at two instants.
The contact forces and motor commands interact, so the arithmetic cannot predict what would happen with a different controller.

## What was replayed

The [conditioning archive](../results.json) retained measurements and samples without complete integration states.
The [observer](budget.py) reconstructed only six frozen prefixes through the last solve before the relevant spike.
For each lead it used an unpushed trial, a successful +5 N s push and the selected 15 N s failure.
It confirmed all available samples in those prefixes, the first clipped ticks and the archived acceleration summaries.
The original outcome labels refer to the earlier full trials.
No commands exceeded the motor limits and no contact, controller or model settings changed.

## Reconstruction before attribution

The budget uses MuJoCo's solved acceleration for the interval beginning at each tick.
It combines the mass matrix including armature, bias and passive forces from that state with the actuator and constraint forces solved for the same interval.
The [MuJoCo forward dynamics pipeline](https://mujoco.readthedocs.io/en/3.3.7/computation/index.html#forward-dynamics) computes acceleration before integrating velocity.
The implicit velocity increments divided by 2 ms were -2272.68 and -2051.20 rad/s^2, different from the solved accelerations below.

For each of the 144 examined intervals, the observer projected individual constraint rows back into all 33 generalized coordinates.
It separated ground contacts, other contacts and noncontact constraints.
Before computing the signed terms, it independently solved both linear systems below and checked the results against the controller request and the simulator output.

```text
M * requested = raw motor + virtual reaction + passive - bias
M * solved    = delivered motor + actual contacts + other constraints + passive - bias
```

Each right side above omits a small measured residual defined as M times acceleration minus the right side.
The budget retains the solved residual minus the requested residual.
The six free-root motor entries are zero.
Peak absolute generalized force reconstruction errors were 1.14e-12 for the request and 1.27e-6 for the solve, in N for translation or Nm for rotation.
The largest independently reconstructed acceleration error was 1.09e-5 in m/s^2 or rad/s^2.
These are equation checks, separate from the solver's convergence tolerance.

## Signed ankle equation

Tick 1642 is 3.284 s, one tick before the left ankle speed marker after the right-lead +15 N s push.
Tick 1739 is 3.478 s, one tick before the right ankle acceleration marker after the left-lead -15 N s push.
Both ankle pitch diagonal inertias were 0.0171245 kg m^2.

| Measurement | Left, tick 1642 | Right, tick 1739 |
|---|---:|---:|
| Requested pitch acceleration in rad/s^2 | +1592.56 | +950.52 |
| Requested motor torque in Nm | -198.908 | -176.195 |
| Delivered motor torque in Nm | -120.000 | -120.000 |
| Virtual pitch reaction in Nm | +218.246 | +182.576 |
| Actual pitch contact reaction in Nm | +83.973 | +87.616 |

Subtract the requested equation from the solved equation.
For ankle coordinate i, move the off-diagonal terms of M times the acceleration difference to the right and divide each term by M[i,i].
The resulting signed contributions add to the requested acceleration.

| Term | Left Nm | Left rad/s^2 | Right Nm | Right rad/s^2 |
|---|---:|---:|---:|---:|
| Delivered minus requested motor | +78.908 | +4607.91 | +56.195 | +3281.58 |
| Actual minus virtual contact | -134.273 | -7841.00 | -94.960 | -5545.29 |
| Other constraints | 0 | 0 | 0 | 0 |
| Off-diagonal inertia | -12.064 | -704.47 | -13.739 | -802.29 |
| Residual difference, rounded | 0 | 0 | 0 | 0 |
| Total difference | -67.429 | -3937.56 | -52.504 | -3066.00 |
| Solved acceleration | | -2345.00 | | -2115.48 |

## Separate full-system check

The second calculation solves the full mass matrix for each source separately.
This already includes coupling.
Do not add these values to the ankle-row terms above.

| Source in rad/s^2 | Left, tick 1642 | Right, tick 1739 |
|---|---:|---:|
| Local pitch clipping | +4964.87 | +3529.95 |
| Same-leg roll clipping | 0 | -413.28 |
| Same-leg knee clipping | -311.01 | -476.78 |
| All other motor clipping | 0 | +232.00 |
| Ground contact | +4465.68 | +4739.31 |
| Subtract virtual support | -13057.10 | -10677.20 |
| Other contact, other constraints and residual, rounded | 0 | 0 |

Both calculations reproduce the same acceleration change within 3e-11 before output rounding.
The [raw measurements](results.json) preserve the signed terms to six significant digits.
Summing the stored rounded terms reproduces each of the 19 selected snapshots to within 0.011 rad/s^2.

## Timing and controls

A gap is the first absolute pitch acceleration difference above 100 rad/s^2.
A reversal requires opposite signs with both magnitudes above 100 rad/s^2.
The thresholds were chosen before replay and apply only within each observed window.
All times in the table are milliseconds after the push.

| Case | Roll clipped | First gap | First reversal | Knee clipped | Pitch clipped |
|---|---:|---:|---:|---:|---:|
| Right lead +15 N s | 0 | 34 | 40 | 42 | 44 |
| Right lead +5 N s, recovered | 0 | None | None | None | None |
| Left lead -15 N s | 0 | 0 | 32 | 28 | 36 |
| Left lead +5 N s, recovered | 0 | 0 | 12 | 14 | None |

Neither quiet window crossed either threshold or clipped a motor.
The successful left-lead push also had a reversal, so this observation alone does not predict failure.
Both suspect runs first reversed 4 ms before pitch clipping.
At tick 1635, the left pitch request was +131.245 rad/s^2 and the solve was -317.181 rad/s^2.
The local contact difference contributed -445.327 rad/s^2 and coupling contributed -3.098 rad/s^2.
At tick 1736, the right pitch request was +165.982 rad/s^2 and the solve was -1127.19 rad/s^2.
The local contact difference contributed -886.003 rad/s^2 and coupling contributed -407.171 rad/s^2.

## Replay

From the repository root in the configured Cloud environment, keep assertions enabled and select an allowed CPU if CPU 0 is unavailable.
The runs used f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989, Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5.
Two independent processes took 5.845 and 5.520 seconds and produced byte-identical JSON.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
study=research/human-motion/walking-pilot/perturbation/conditioning/budget
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$study/budget.py" | cmp - "$study/results.json"
```

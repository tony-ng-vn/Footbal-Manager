# Validation on fresh openings

The [frozen method](results/frozen.json) ran on seeds 78510000 through 78510063.
Both instructions had at least one paired, uninterrupted request in all 64 openings.
Both candidate forecasts differed from the recent estimate.
This passes the [coverage check](forecast.md#fixed-splits) without using the direction of either result.

| Press | Requests | Scored | Short error | Long error | Combined error | Combined changed start |
|---|---:|---:|---:|---:|---:|---:|
| 0.64 | 1,285 | 1,279 | 12.06 cm | 16.52 cm | 9.67 cm | 5 |
| 0.86 | 1,330 | 1,325 | 12.62 cm | 16.86 cm | 10.91 cm | 6 |

These are mean absolute errors in the nearest paired defender's distance from the proposed lane 250 ms later.
Short uses 50 ms and Long uses 200 ms of motion.
Combined adds the earlier observation to Short.
There were 11 requests without paired positions and no interrupted forecast.
No new timing choice was executed.
See the [full validation record](results/validation.json) for both uncertainty checks and the descriptive groups.

This phase took 90.50 seconds with 84.76 child CPU seconds and 360 MiB peak child memory.
One low-priority worker used Node 24.13.0 on macOS arm64.
No confirmation seeds were opened in validation.
Before scoring the final range, the same worker must reproduce the validation trace and reserve 78520000 through 78520511.

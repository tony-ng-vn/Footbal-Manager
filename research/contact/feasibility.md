# Can timing alone supply the speed?

**Twelve of fourteen shots asked more of the leg than the experimental stroke can deliver, even if the point of contact moves.** The pass at 1002/3 and the shot at 42/95 both leave room. Those two examples alone would give an overly optimistic view.

This checks [the isolated forward stroke](stroke.md) against previously recorded actions. No change to the controller, ball response or recording format. All distances are to the centre of the effective boot in the pitch plane. No part of the test uses visible shoes.

## What was measured

For each original strike, interpolate the root within the actual 120 Hz step. Project the vector from the root to the swept disc centre on the achieved heading. Project the response velocity **minus the root's displacement per second** on that same axis. Call these $r$ in metres and $u$ in m/s. Keep the sideways components and the actual travel discrepancy in the output. The ball's outgoing speed is never a substitute.

Give the trial leg the whole interval from 0.11 to 0.59 m ahead of the root. The rear limit here is a stroke choice independent of the ball radius. Start from rest, allow 110 m/s² of acceleration and 130 m/s² of braking, cap forward speed at 8.9 m/s. Keep the leg stoppable on a miss, with no credit for impact recoil. These are **trial assumptions** based on a single fitted motion and a reach estimate.

For step length $h$ and contact fraction $f$, the least travel in the steps next to impact is

$$D(u,a) = h\sum_{j=1}^{\infty}\max(0,u-jah).$$

The current step travels another $uh$, split at impact. The margin before is $r-0.11-D(u,110)-fuh$. The margin after is $0.59-r-D(u,130)-(1-f)uh$. Their sum is independent of both position and fraction. It reaches zero at **7.557 m/s**. A 12 m/s request would therefore need at least 4.443 m/s from the runner under these assumptions. Changing the launch instant alone cannot supply that speed at the same root velocity.

Turning, side travel, available preparation time, hip height and a stable support can impose additional constraints. Positive room only passes the forward-distance check. Negative room rules out this particular stroke under the assumptions above. [Support](support.md) and [the exact trace](trace.md) address different questions.

## Results

Small matches on [bc2266b](https://github.com/tony-ng-vn/Footbal-Manager/tree/bc2266b), seeds 42, 1002 and 1003. The recorder and uninstrumented match hashes agreed. In order there were 23, 27 and 26 powered impulses, with 5, 5 and 2 outside the bound. There were also 298 passive impulses. No strike was excluded for negative speed or an out-of-range centre.

| Request | Powered contacts | Outside either margin | Outside the full span | Largest absolute travel vs response difference |
|---|---:|---:|---:|---:|
| Carry | 16 | 0 | 0 | 3.564 m/s |
| Pass | 46 | 0 | 0 | 6.050 m/s |
| Shot | 14 | 12 | 12 | 11.530 m/s |

The same twelve exceeded **both** margins. Eleven also exceeded the nominal 8.9 m/s speed cap. The projection omits up to 0.856 m/s of transverse motion. Values below are measured at the original contact. Negative room is missing travel.

| Source and zero-based event | Forward root | Additional speed needed | Maximum there | Drive room | Braking room |
|---|---:|---:|---:|---:|---:|
| 42/95 | 2.541 m/s | 4.959 | 6.769 | +187 mm | +85 mm |
| 1002/3 | 0.582 m/s | 5.395 | 7.183 | +150 mm | +85 mm |
| 1002/110 | 0.473 m/s | 11.527 | 7.388 | −347 mm | −290 mm |
| 11v11 a76f9c1/104 | 0.478 m/s | 9.357 | 6.708 | −86 mm | −170 mm |

The last row was a **pass**. Of eight powered contacts in the previously [retained 11v11 excerpts](bursts.md), only that one exceeded both margins. Seven were carries. The other 62 powered contacts in the two openings lacked the required high-rate rows. These clips were selected around bursts. They cannot estimate a match-wide rate. No additional autonomous opening or training run was used.

## Repeat

Use a single low-priority Node 24 process. A number runs a development match. A file reads existing recorder rows and hits only, including a gzip capture when available. The latter never runs the match again. Keep the listed small seeds separate from held-out studies.

```bash
source cloud/env.sh
nice -n 16 node --single-threaded research/contact/feasibility.mjs 42 1002 1003
node research/contact/trace.mjs 42 95
node research/contact/feasibility.mjs artifacts/contact/trace-42-95.json
```

The output retains event order and indices. `outside` counts recorded impulses without a matching high-rate step, including passive contacts. `exceeds` refers to the trial constraints. A missing `exceeds` with `excluded` signals a reverse or out-of-range case, never a pass.

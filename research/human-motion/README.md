# Physical player experiments

Cloud pilots used `f56db29` plus the study files here.
That commit alone lacks the pilots, Movement Lab and browser MuJoCo.
The browser demo walks on flat ground with ideal sensing.
The push studies below ran offline.
[Match Lab](../../docs/match-lab.md) still runs its own motor and contacts.

## Review snapshot

This branch includes the [match engine](../../src/eleven/), the local labs and all three Cloud studies.
The [walking replay](evidence/walking/walk.mp4) shows the physical model.
The [push comparison](experiment-c/mpc/windows/search.mp4) shows an offline controller.
Neither video shows the match player.

The [browser checks](evidence/browser/summary.json) used the [listed inputs](evidence/browser/inputs.sha256) before packaging.
The archived results also include [foot placement trials](evidence/recovery/placement/) and the [G1 comparison](evidence/g1-reference/).
The original camera recordings, third-party robot assets and disposable environments are excluded.

## Try the local demos

From the root with Node 24+ and the local lockfile, run `npm ci` once, then `npm run dev`.
Use WebGL 2 and the URL Vite prints.

- At `/mujoco.html`, [push the shoulder](../../docs/browser-recovery.md) at 30 N s and compare One step with Fixed stance after reset.
- At `/mujoco.html?policy=choice`, [compare cases 8 and 3](../../docs/browser-step-choice.md).
  Standing saves case 8 and stepping saves case 3.
- At `/mujoco.html?policy=walk`, [play six forward steps](../../docs/browser-walking.md) or pause at 5.184 s and press Stop walking.
  Select **Try other response** to see how waiting avoids motor clipping but adds 32 cm of travel.
- At `/movement.html`, [compare recordings](../../docs/movement-lab.md) with local video.
  The CMU examples show motion without measuring forces.
- At `/body.html`, [press K to kick](../../docs/body-lab.md) with the separate fitted-motion controller.

## What to keep

- Keep [Recovery](../body/recovery.py) and standing as paired baselines.
  [Support feedback](support-pilot/README.md) broke even and the [trailing pulse](trailing-pilot/README.md) added four falls.
  [Changing leg proportions](proportions-pilot/README.md) erased the default-grip advantage.
  [Declining a step](trailing-pilot/step-choice/independent/README.md) helped on single pushes but lost 12 successes after reversals.
  [Reopening the decision](trailing-pilot/step-choice/independent/rearm/README.md) added slip without rescues.
  In the [snapshot test](trailing-pilot/step-choice/independent/rearm/snapshot/README.md), restarting Recovery at the known second push saved both reversal failures but neither late same-direction failure.
  The [directional rule](trailing-pilot/step-choice/directional/README.md) lost 22 of Choice's 166 successes across 420 single pushes and gained none.
  Next, test how the first step affects balance before a second push.
- Keep the [scheduled walk](walking-pilot/metrics.json) for [stop comparisons](walking-pilot/stopping/README.md).
  In the offline [phase scan](walking-pilot/stopping/phase/README.md) at 0.45 m/s, missing the load window by 2 ms added 321 mm of travel.
  The offline [shortened step](walking-pilot/stopping/phase/stride/README.md) cut that jump to 6 mm but introduced a 706 ms jump in settling time at the start of weight transfer.
  The [dense sweep](walking-pilot/stopping/phase/stride/dense/results.json) tested every 2 ms from ticks 1819 to 1880 at 0.45 m/s with the left foot leading.
  All 62 stops passed, with a maximum adjacent travel change of 8.753 mm and a maximum settling time of 1.984 s.
  To reproduce it, follow the shortened step setup and run [dense.py](walking-pilot/stopping/phase/stride/dense/dense.py) in place of stride.py.
  [Moving the swing foot](walking-pilot/perturbation/README.md) still passed only 6 of 24 pushes.
  [Smaller physics steps](walking-pilot/perturbation/stability/README.md) resolved two invalid runs into falls.
  At the [two ankle reversals studied](walking-pilot/perturbation/conditioning/budget/feasibility/README.md), the requested vertical load was too low for the requested pitch moment.
  Adjusting pitch alone saved neither walk, so test contact forces and moments together next.
- Keep [fixed stance for receiving](receiving-pilot/README.md).
  [Shifting weight before withdrawal](receiving-pilot/support/README.md) improved support but sped up the ball.
- Compare against the immediate Body Lab kick.
  [Replanning](boot-window/earliest/README.md) delayed a playable strike and [pressure](boot-window/pressure/README.md) erased both fresh gains.

## Reproduce the evidence

Use the [Python setup](../README.md#reproduce-locally) on Linux for MuJoCo 3.3.7 and Node 24 for [kick trials](boot-window/README.md).
Use a disposable copy with all study files.
Follow-ups check parent files by hash and [trailing trials](trailing-pilot/pilot.py) overwrite saved CSVs.
The live browser uses MuJoCo 4.2.0 and ideal sensing.
Its checks read [choice cases](trailing-pilot/step-choice/cases.csv), walking metrics and [stop rows](walking-pilot/stopping/results.json) from this tree.
Mirrored runs on flat ground do not establish match reliability or 22-player cost.

For the separate [G1 robot](../g1-reference/README.md), run setup and `run.py` before [paired.py](../g1-reference/PAIRED.md).
It reads ignored assets and `results.json` in `artifacts/g1-reference/`.

## Cloud studies included on this branch

- [A](https://github.com/tony-ng-vn/Footbal-Manager/tree/a5648f0c35dce769e454f4cce20602e9c0194dc7/research/human-motion/experiment-a) fits a left-foot cut by hand and [B](https://github.com/tony-ng-vn/Footbal-Manager/tree/63548c6882d38fb9e8a1d24c871e4d6d81ba4e1b/research/human-motion/experiment-b) estimates poses with gaps.
  The [A handoff](experiment-a/HANDOFF.md) and [B handoff](experiment-b/HANDOFF.md) describe the inputs and limitations.
  Replaying B on macOS with Python 3.12 and NumPy 1.26.4 reproduced the drill and metrics byte for byte.
  The only difference in motion.json was frame index 3's yaw, by about 1.1e-16 radians.
  The original exports are preserved.
  Before `MOVEMENT_CLOUD=1` checks, [extract the JSON](../../docs/movement-lab.md#local-cloud-review) into ignored `artifacts/movement/cloud/`.
  [Alignment](alignment/README.md) also needs A's earlier `b608eee`, ffprobe and the exact unbundled MOV.
- [C's offline search](https://github.com/tony-ng-vn/Footbal-Manager/tree/d27b1e520c3f64517813c81ae849ebf1a3f733cf/research/human-motion/experiment-c/mpc/windows) prevented 27 of 29 falls but increased sliding and took a median 597 ms per selected response.
  Follow the draft instructions to export CMU motion, build the native planner and run `horizons.py --search`.
  `recovery_audit.py` needs the resulting ignored trajectories under `artifacts/experiment-c/search/`.

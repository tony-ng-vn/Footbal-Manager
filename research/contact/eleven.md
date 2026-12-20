# Can a moving boot block a pass near a full-size goal?

**Test before changing the solver.** Use the same runner, motor, swept ball and restart logic. Work in pitch metres, radians from +x towards +y and seconds. The reference ground is 105 × 68 m with a 7.32 × 2.44 m clear goal. Run two active players first and then add moving teammates and opponents to reach 22. One low-priority CPU process. No training or match seed search.

Run a pass towards the goal. Vary the keeper's lateral start, movement and facing one at a time. Separately change only the requested pass angle, then vary the approach to test whether the same explanation holds. Reverse the order of the runners and reflect the play at the other goal. Check whether an ordinary outfielder could make the same contact. Preserve the order of operations in the existing solver.

Measure the requested direction, foot approach, ball departure, clearance at the keeper and ordered impulses. Track any post, exit and restart after the attempt. Follow a corner or goal kick through another live contact. The hypothesis is that normal direction and closing speed explain the block or miss. A shirt number, player identity or keeper flag cannot supply contact. A changing direction may require changing the approach. No keeper hands, diving or special outcome rules.

Use the geometry screen to find failures before recommending runtime changes to the integration owner. A controlled path can reveal a missing physical limit. These samples cannot estimate how often a keeper would make a save.

## Controlled results

On `9f99e1c` and `7000c8c` the same nine drills produced byte-identical result files. Each ran seven ways, twice with and without instrumentation, in a 105 × 68 m period. The pair and the 22 runners agreed through the restart award and spot. The nearest restart taker can differ across rosters. Reversing the 22-player array or changing the keeper flag gave the same ball path and ordered contacts through the entire drill. Changing the attack team, rotating the play through 180° or doing both preserved the times within 1 µs and mirrored positions within 0.01 mm through the award.

| Controlled change | Departure | Keeper result |
|---|---:|---|
| Lateral run from 0.50 s | 0° | Touch at 1.3133 s |
| Start 0.10 s later | 0° | Goal, nearest sampled clearance 64 mm |
| Start 0.10 s earlier | 0° | Goal, 88 mm |
| Keeper faces 15° further round | 0° | Goal, 224 mm |
| Keeper faces 15° the other way | 0° | Touch at 1.3198 s, corner, next kick at 15.6431 s |
| Turn only the passer +6° or −6° | −6.70° or +6.70° | Goals, 287 or 558 mm |
| Rotate the approach and heading +6° | +6° | Goal, 371 mm |
| Rotate both +28° | +28° | Wide, goal kick, next kick at 3.5476 s |

Departure is the first recorded horizontal velocity after impact relative to the attacking axis. Clearance is the smallest sampled boot-to-ball centre separation minus 210 mm, after the kick and before the line, at 120 Hz within playable height. A swept event determines contact. The sample can miss the true minimum. Turning only the torso moves the boot across the line of the pass, so the contact normal can point opposite the requested turn. The aligned run-up isolates this effect.

### Repeat with the full-pitch engine

From this checkout with the integration commit available, use an empty export. This keeps the tested engine and the research files separate from active branches.

```sh
source cloud/env.sh
mkdir -p artifacts/contact
d=$(mktemp -d artifacts/contact/period-XXXXXX)
git archive 7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e src package.json | tar x -C "$d"
mkdir -p "$d/research/contact"
cp research/contact/{drills.ts,observe.ts,goal.mjs,eleven.mjs} "$d/research/contact/"
(cd "$d" && nice -n 10 node research/contact/eleven.mjs)
```

## Restart clearance and personal contact

The original goal exercises deliberately use dimensions alone. [8ddd9df](https://github.com/tony-ng-vn/Footbal-Manager/tree/8ddd9dfe9b14daa071fa9efefbfdc6d5411514d6) adds markings and personal touch feedback to configured periods. Repeat the export above at that commit, including `restart.mjs` in the copy. In the export run `nice -n 16 node research/contact/restart.mjs`. This uses one process and controlled commands.

* The original nine unmarked results remained byte-identical. On the marked pitch the wide shot earned the same goal kick at 1.80 s. Leaving the previous shooter in the area prevented release through 10 s. Giving the opponents the actual squad controller at the whistle led to a kick at 4.5606 s with two runners and 4.5595 s with 22.
* With a marker's boot initially 1 mm clear of the stationary ball, the referee kept the ball still for all 141 frames of refusal. Immediate retreat and retreat after one second allowed contact at 3.172529 and 4.172529 s. All 24 reversed orders agreed across both teams, ends, roster sizes and three retreat timings.
* The two-way contest retained the same eight ordered impulses. At tick 10 both players felt the contact in a configured period. Only the last player did in the legacy drill. All 224 saved continuations matched, including motor memory, frames, events and private contact flags. These probes have stateless command programs. A live controller would also require its own memory.

**Earlier failure.** On [7caf75c](https://github.com/tony-ng-vn/Footbal-Manager/tree/7caf75c) an unmarked kick could go ahead at 0.672529 s with the marker still in place. Reversing the roster then produced 16 differences in 24 checks. In the first pair a vertical residual of about −4.5 × 10⁻¹⁸ m/s versus zero selected flight versus rolling, then a 4.9 nm divergence. The new markings prevent that illegal release. They do not establish order independence in a legal squeeze. Pass `--unmarked` to exercise the old geometry. The probe returns failure for any disagreement. The integration owner controls the referee and contact engine.

## Autonomous recording, separate evidence

Read [95fe083](https://github.com/tony-ng-vn/Footbal-Manager/tree/95fe083) from the same engine without starting another game. These are 20 Hz samples with exact event times. An intent starts at its tick. The prepared swing in that frame is the state **before** that command.

* Home 5 requested 9.66 m/s at 27.100 s with 102 mm horizontal clearance. At 27.200 s the player had already switched to chase with 3 m/s of residual preparation and 232 mm clearance. Away 7 took control at 27.625 s.
* Away 7 asked to shoot at 92.500 s and reached 12 m/s of preparation at 92.800 s. Even the closest sampled approach at 92.850 s left 442 mm of air. Home 5 touched first at 94.005252 s. No shot was struck.
* Home 1 made nine passive contacts from 95.826398 to 96.402307 s. At 97.250 s the keeper was chasing with a 607 mm gap. The ordered sequence was post 97.217065, Away 9 touch 97.258596, post 97.266289, Away 9 touch 97.268427. The last three contacts fit inside one 50 ms sampling interval. A straight line through the frames loses them.

No private sightings, internal leg history or per-contact impulse vector were included in that export. No claim about which anatomical foot moved, or what the player would have done with another controller, follows from it.

```sh
git archive 95fe0836eb9194ff941a1879139892b937703212 minute.json.gz rebound.json.gz | tar x -C "$d"
node research/contact/sample.mjs "$d/minute.json.gz" home-5 27.1 1
node research/contact/sample.mjs "$d/rebound.json.gz" away-7 92.5 1.55
node research/contact/sample.mjs "$d/rebound.json.gz" home-1 95.8 1.5
```

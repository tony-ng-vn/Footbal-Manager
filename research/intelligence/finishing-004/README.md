# Experiment 004 · Can a lone forward adjust a shot as the ball moves?

**Physical limit under review.** Of the 66 goals only the match-trained player scored on 899 previously tested chances, [62 began with a strike beyond the experimental leg's travel budget](components.md#can-the-leg-supply-the-recorded-strike). The trial limit also affected 10 of 13 goals unique to the drill player. Keep both offline. The original scores describe the recorded simulator.

In a [small trial with a moving boot](components.md#which-approaches-changed-with-a-moving-boot), both trained players reached the ball first on the same eight of twelve pressured starts. The match player scored five directly and the drill player scored none. The trial had no goalkeeper.

**Follow-ups** · [Meeting the ball under pressure](pressure.md) learns a short ball forecast. [Motor practice](movement.md) compares learning with and without a live opponent. [Match transfer](transfer.md) tests the same player in open play.

**Start with [the 3v3 result](open-play.md).** On 3,667 new opportunities, match practice produced 519 direct goals, equal extra drill practice produced 294, and the ordinary game produced 166. The extra drill player actually touched the ball first more often. These are isolated shot decisions on a recorded 3v3 build. The [component study](components.md) separates changes in movement, turn and swing. The [full-minute comparison](individual.md) checks the effects on both teams. Everything here runs offline.

The same frozen player [faced two different kinds of defensive cover](screens.md) on new 3v3 starts. Against higher cover the player scored 72 direct goals compared with 37 after equal drill practice. Against deeper cover the counts were 57 and 41. The match-practice player got to the ball first less often in both comparisons.

**The entire-minute test is blocked.** The [runner audit](individual.md) caught a collision that took an ordinary player beyond the allowed distance outside the pitch. Keep the frozen actor offline.

The [bounded step comparison](approach.md) gained six net first contacts but lost seven net goals on 459 held-out approaches. It failed validation. The original weights remain unchanged.

## Limits beyond the small pitch

The [11v11 recording](https://github.com/tony-ng-vn/Footbal-Manager/tree/95fe0836eb9194ff941a1879139892b937703212) from `integration/eleven` at `7000c8c` is an observation only. The first minute has no shot aim. In the rebound excerpt the first open-play goal aim is at relative tick 6, match tick 1850 (92.500 s). Add the 1,844-tick offset and divide by 20 Hz. The away player requests 12 m/s and the effective boot reaches that prepared speed at 92.800 s. The nearest sampled boot and ball centers before the next touch are 0.652 m apart at 92.850 s. Contact requires 0.210 m. At 93.450 s the player starts chasing again. The first physical contact is by a defender at 94.005252 s. A plan, a prepared swing and a strike are three different observations.

This player was at x = −39.161 m, aiming toward x = −52.5 m. The archived 3v3 detector expects x = −16 m and would ignore that decision. Its signed forward distance would be −23.161 m instead of +13.339 m. A future transfer needs the configured goal line and attack direction. The recording has no original private observations or motor checkpoint for a paired trial. There is no evidence here that the learned controller would have won this ball.

The [practice check](practice.md) found 47 wide, pressured starts that met three of the recorded conditions. All 47 were sampled in training. With the original tactical aim fixed, removing opponent tracks changed none of 1,382 eligible first movement requests. Removing the ball velocity estimate changed 1,259 of 1,261.

### Can the same player recognize the same approach at either end?

The [coordinate check](coordinates.ts) takes 175 already exposed 3v3 observations from games 1450–1473, with 80 home and 95 away. Keep the player's position, velocity, the observed ball and the intended target fixed relative to one another. Move this local arrangement to the matching end of a 105 m pitch, the opposite end of the 32 m pitch, then the opposite end of the 105 m pitch. This checks the motor after selection of a shot. It does not run the 3v3 opportunity detector on the larger pitch.

In every case, feeding those new coordinates straight into the archived motor changed at least one requested component. Instead use the signed distance to the intended goal line. For direction `s` (+1 or −1), the input copy uses `x_local = 16 − s × (goal_x − x)` and `vx_local = s × vx`. Reflect the heading toward that end and keep the real distances, time and speed. The existing lateral mapping already centers on the selected target.

All 525 copies of the original observations then reproduced the step in metres, heading vector and swing request in m/s within 1e−8 per component. The largest absolute difference was 7.11e−15. This is a coordinate identity on rearranged observations. It says nothing about choosing the right shot, the goalkeeper, defending, new goals or game outcomes. No new player was trained, no interface changed and the archived controller remains untouched. The single-worker check took 9.0 s elapsed and 12.7 CPU seconds.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
FINISHING_REV=b029c82a1bc9d2193959f70e5de95588d8360aa8 \
  nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/coordinates.ts"
```

## Replaying an earlier physics build

The match engine has since changed how several feet meet the ball. Replaying the archives requires a checkout containing Git object `bc7beb2fc53098e61c88e6c79121f3aac3354773`. Python loads the archived game modules and 3v3 helpers from Git by default. The Node commands below use the same loader explicitly. This leaves the checkout unchanged. For a separate current-build measurement, record a full commit ID in `FINISHING_REV` before starting the worker.

```bash
(
  source cloud/env.sh
  lab=research/intelligence/finishing-004
  py=research/intelligence/.venv/bin/python
  unset FINISHING_REV
  "$py" -B "$lab/train.py" verify
  "$py" -B "$lab/train.py" verify --file "$lab/speed.json"
  "$py" -B "$lab/pressure.py" verify
  "$py" -B "$lab/movement.py" verify
  nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/transfer.ts" --first 6040001 --count 96
  "$py" -B "$lab/open_play.py" verify
)
```

Do not compare counts taken on different physics builds as a training effect. The 1v0 and 1v1 lab models the original rigid boot. Check newer mechanics with the full match simulator.

An isolated CPU study on the 3v3 motor, individual sensor and physical contacts. The game never imports this directory. This follows the exploratory one-command 004A. The new trials include several decisions and have a different distribution and duration.

**The short clock hid most finishes on very fast balls.** On 384 fresh starts at 2.55–3 m/s, the trained player scored zero by 2.4 seconds and 282 by 4.8 seconds. In 273 of those 282 goals the first touch itself happened after 2.4 seconds. One attacker alone can wait for the ball to slow down.

| Goals in 384 fresh starts, 2.4 s (4078219) | Original | Extra practice at ordinary speeds | Practice including faster balls | Game controller |
| --- | ---: | ---: | ---: | ---: |
| Stationary | 384 | 384 | 384 | 384 |
| Rolling | 376 | 383 | 380 | 379 |
| Wide | 330 | 363 | 352 | 317 |
| 1.6–2.5 m/s sideways | 35 | 83 | 107 | 70 |
| 2.55–3 m/s sideways | 0 | 0 | 0 | 0 |

The faster group gained 24 fast goals against equal practice (36 gains, 12 losses, +6.25 percentage points, paired 95% interval +2.89 to +9.61). It lost 11 wide goals against equal practice. Two of three matched training seeds improved on fast balls, by −1, +2 and +37 goals respectively. The result depends on the seed. The earlier [base study](results.json) selected seed 412 at update 140. Its original wide result was 334 versus 306, while fast balls fell to 25 versus 70. The [follow-up archive](speed.json) uses new test starts and selects 416 at update 110 for fast practice and 414 at update 110 for ordinary practice.

## Run from the repository root

Use the project's Node 24, Python 3.12 and the existing CPU PyTorch environment. One low-priority process trains with one Node simulator over standard input. No web server, network, scheduled task or extra dependency is needed.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/train.py" verify
"$py" -B "$lab/train.py" verify --file "$lab/speed.json"
"$py" -B "$lab/train.py" timing --file "$lab/speed.json"
```

To rerun the whole bounded study from scratch, choose a fresh output stem and run this block after setting the variables above.

```bash
out="$lab/repeat"
"$py" -B "$lab/train.py" train --file "$out.json" &&
"$py" -B "$lab/train.py" adapt --source "$out.json" --file "$out-speed.json" &&
"$py" -B "$lab/train.py" verify --file "$out-speed.json" &&
"$py" -B "$lab/train.py" timing --file "$out-speed.json"
```

No manual checkpoint choice is required. The two archives contain weights and validation histories. Use a fresh `--test-seed` per phase for a future independent study. Once published, all panels are exposed. Recorded with match code at `5c7b960`, Node 24.22.3 and Python 3.12.14 using the [research dependencies](../requirements.txt). The 9 fits used 138,240 training starts in total. The timing check reads a frozen archive and writes nothing.

## Protocol

- A live rolling or stationary ball, one home player facing roughly upfield, no keeper, no restarts. Up to 2.4 s, 20 Hz observations, 120 Hz physics. An episode ends on exit or timeout. +1 only on a legal crossing of the opposing goal after the player touched the ball. No intermediate rewards. Multiple touches are possible.
- The network gets 13 scaled features derived from self, goal and sensed or remembered ball. It requests two displacements, heading and swing every 200 ms. It can backpedal but yaw is limited to ±1.2 radians towards the attacking end. Left/right reflection shares weights. It has no teammates, opponent information, raw incoming velocity at the opening, or ball control privileges.
- CPU PPO with a separate value network, four clipped updates per batch and unit discount. Train seeds 411–413 separately. Every ten batches, validate on 96 fixed cases in each of four stages (NumPy generator 4077000). Advance on 70/96 at the current stage. Stop after three consecutive checks at ≥91/96 on every stage or 160 batches of 96. Keep the earliest highest total per run and select the best by validation only, breaking ties in seed order.
- Reserve 4077219 for testing after selection, 384 openings per panel. Primary comparison is goals on the wide panel versus the existing 20 Hz rule controller, on identical starts. Require a gain over one percentage point with a positive paired 95% lower limit to justify further comparison. No automatic changes to gameplay. Secondary comparisons include the initial actor, a constant forward kick and the selected actor holding its first absolute command.
- The fast panel pairs 192 starts with opposite lateral velocity, 1.6–2.5 m/s in magnitude vs at most 1.45 in practice. Both directions share the first view. Report pairs scoring both ways. Intervals use the standard error of paired differences, clustering opposite directions. They apply to fixed policies, not uncertainty across training seeds.
- The archive uses Node for all reported evaluation outcomes. The Python actor trains through the same Node physics. Verification rechecks the hidden-velocity condition, deterministic evaluation and a float32 vs JS outcome comparison on 32 additional cases (4077001).

## Speed transfer follow-up

After inspecting the first test, freeze its validation winner. For the next study, start two groups at those same weights, with a new critic and optimizer for each run. Match seeds 414–416, 160 batches × 96 trials, optimization schedule, sensing, reward, controls and validation. The only intervention is the distribution of incoming lateral velocity.

- Control continues on wide starts. The challenger keeps one third of each batch unchanged and gradually increases lateral speed for the remaining two thirds from 1.15–1.8 to 1.6–2.5 m/s over 80 batches.
- Select checkpoints including the starting point on the total goals from 96 wide and 96 fast validation trials (4078000), every ten batches. Break ties by earlier checkpoint within each run, then lower seed across runs.
- Reserve 4078219 for testing. Compare both winners and the original on identical fresh starts. Primary outcome is the change in fast goals against the equal-budget control. Require a positive lower limit on the paired 95% interval, an improvement on at least two of three seed comparisons and a drop of at most two percentage points on wide starts relative to the original. Also report the unchanged game controller and a harder 2.55–3 m/s panel outside both training distributions. No checkpoint is installed in the game.

## Was the clock hiding late finishes?

On the exposed speed test, all controllers scored 0/384 at 2.55–3 m/s. Doubling only the time allowed to 4.8 s changed this to 297/384 for the chosen speed actor and 80/384 for the game controller. To check the finding, keep the weights fixed and repeat both durations on a fresh panel (4079219). Count goals at 2.4 s, goals added by 4.8 s, and how many of those additional goals came from starts with no touch by the first cutoff. Keep the original scores as primary. A late goal against an empty net does not establish that the same time would be available under pressure.

| Fresh starts, 384 per row | By 2.4 s | Additional goals | Of these, first touch after 2.4 s | By 4.8 s |
| --- | ---: | ---: | ---: | ---: |
| 1.6–2.5 m/s, speed actor | 101 | 170 | 38 | 271 |
| 1.6–2.5 m/s, game controller | 50 | 45 | 0 | 95 |
| 2.55–3 m/s, speed actor | 0 | 282 | 273 | 282 |
| 2.55–3 m/s, game controller | 0 | 84 | 84 | 84 |

Holding the first command fixes an absolute target even if the ball rolls away. That comparison alone cannot isolate how much the player anticipates movement. Nothing in the drill tests shot selection, passing, teamwork, a goalkeeper, or learning within a live match.

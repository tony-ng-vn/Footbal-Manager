# Match 2203 | The second touch

[Play the offline replay](<$PHASE1/keeper/Second touch.html>) | [Inspect the 26 contacts](<$PHASE1/keeper/contacts.csv>) | [Read the 12 rounds](<$PHASE1/keeper/feedback.json>) | [Review the complete patch](<$PHASE1/keeper/keeper.patch>)

**Keep Away's goal.**
Home 1, Ivo Vale, aimed back into the field with Away 9 closing.
His powered strike barely changed the ball's speed toward his own line.
A turn swept his already spent boot into the ball 13.58 ms later.
Holding his facing steady removed that immediate touch and delayed the goal by 313 ms.
The ball was already on course to cross.
When Away 9, Ciro Luz, slowed down but stayed visible, Vale changed his aim and conceded 181 ms earlier.

**The next test should start after the first block.**
The keeper's short forecast put a spinning ball at rest when it was still travelling at 2.07 m/s.
Test whether successive private sightings can improve the first recovery step and the angle at the next contact.
Keep the ball, referee and physical limits fixed.
Count any previously clean outlet lost as well as any newly reached ball.
This selected play does not establish how often this happens or justify a gameplay change.

## How to watch

The page opens at the final strike.
Use **From start** to follow the shot, or **Strike**, **Touch** and **Goal** to see the last two contacts and the crossing.
**Auto slow** stretches the decisive interval.
The arrow keys and the -1 and +1 buttons move between measured samples, including the exact fractional contacts.
The close view shows the effective boot at scale.
Pink shows the direction the contact solver used for the foot.
Yellow shows ball travel.
The dashed yellow line points to the requested aim.
Open **Inspect the current sample** for positions, readings, requests, heading, impact velocity and incoming and outgoing ball velocities.
**Hold facing** starts at the time of the missing touch.
**Slow Away 9** and **Omit Away 9's track** separate a physical change from a change to one private decision.

The 4.134 s original clip begins at 3152.35 s.
The fuller trace starts at 3150.20 s and ends at 3157 s.
All coordinates below use metres, velocities use m/s and time uses seconds from match start.
Positive x is right, toward Home's goal in the second half.
Positive y is down in the plan view.
Angles run clockwise from positive x.
The recorded goal event names the last toucher and the scoring team separately.
The model supplies no evidence of human intent or independent ruling on individual scorer credit.

## What reached the goal

| Match time | Recorded play and reconstruction |
| --- | --- |
| 3150.409447 | Tari Cole, Away 10, passes from (43.181, -15.219). |
| 3151.562673 | Ciro Luz, Away 9, meets the pass at (38.655, -6.276). |
| 3152.744077 | Luz shoots from (38.091, -5.133) at 15.70 m/s. Vale's last ball sample at the decision is 0.20 s old. |
| 3153.845230 | Vale has a fresh reading and requests receive with zero swing. His boot cuts the arriving speed from 8.17 to 1.84 at (50.091, -0.782). |
| 3154.050000 | A control event is recorded during a cluster of contacts. The ball remains independent. |
| 3154.150000 | The ball leaves a touch at 0.353 with spin (-17.55, 42.44, -0.28) rad/s. |
| 3154.516667 | Ground grip has brought it to 2.141 with no further foot contact. Translational plus rotational kinetic energy has fallen from 3.685 to 1.642 J. |
| 3155.326114 | The first powered carry at (52.020, 0.245) changes horizontal ball velocity from (1.133, 0.578) to (0.176, 3.547). It still drifts toward the line. |
| 3155.700000 | Tick 63114 selects the final carry with a fresh reading of Luz, 2.61 m from the ball and 2.69 m from Vale. |
| 3155.987380532454 | A powered strike during carry occurs at (52.328004, 1.768410). |
| 3156.0009590748045 | A passive touch during chase occurs at (52.333932, 1.800073). |
| 3156.484448448459 | The entire ball crosses at (52.610000, 3.049567). The score changes from Home 0-1 Away to Home 0-2 Away. |
| 3156.500000 | Home 9 takes the restart position for kickoff. |

The outlet choice, the contact and the restart can be checked against the [archive extract](<$PHASE1/keeper/anchor.json>) and [full incident trace](<$PHASE1/keeper/incident.json>).
There are 24 physical contacts from the shot onward, including 23 by Vale.
The title refers to the second of the final pair.

### What the keeper could see

The [sensor]($EXPERIMENT_CHECKOUT/src/small-match/perception/sight.ts:7) estimates velocity from recent positions.
Its [rolling forecast]($EXPERIMENT_CHECKOUT/src/small-match/perception/sight.ts:19) has no access to actual spin, true velocity or later contacts.
At 3154.20 the fresh estimate was 0.425 m/s.
I evaluated the stock rolling forecast on that exact private reading at a diagnostic horizon of 0.30 s.
Its predicted endpoint was at rest at (50.462, -0.551).
The actual ball reached (50.759, -0.398) at 2.071 m/s without another touch, a 0.334 m position error.
The [ground calculation]($EXPERIMENT_CHECKOUT/src/physics/motion.ts:50) couples slip and rotation.
The measured surface slip fell from 4.855 m/s to essentially zero as energy fell.
The later speed increase does not require a hidden second kick.

At 3155.05 the private roll stopped at x = 52.424 while the actual ball left alone would cross at 3156.089114.
By 3155.70 the keeper's [crossing check]($EXPERIMENT_CHECKOUT/src/eleven/decisions.ts:86) projected the painted line at y = 2.448, between the posts.
That roll ended at x = 52.577, short of the whole-ball threshold at 52.61.
There is evidence of a dangerous projected path at the choice.
The check does not predict a referee award.
See [sight.json](<$PHASE1/keeper/sight.json>) and [earlier.json](<$PHASE1/keeper/earlier.json>).

### What the player asked for and what the boot did

At tick 63114 the [candidate ranking]($EXPERIMENT_CHECKOUT/src/small-match/player.ts:181) gave the short carry 0.657, the next carry 0.111 and the best pass to Home 5 -1.149.
These are model scores.
The selected aim was (51.700, 3.803), back into the field from the ball's (52.187, 1.211).
The [body approach]($EXPERIMENT_CHECKOUT/src/small-match/player.ts:292) keeps changing as the ball rolls.
By tick 63119 the movement target was (52.528, 1.735), just beyond the paint, while the ball aim stayed infield.
The engine's [motor]($EXPERIMENT_CHECKOUT/src/small-match/movement.ts:107) positions one boot relative to the achieved body heading.

| Measurement | Strike during carry | Touch during chase |
| --- | ---: | ---: |
| Decision tick | 63119 | 63120 |
| Step, zero-based substep, fraction | 378718, 4, 0.485664 | 378720, 0, 0.115089 |
| Body centre at contact | (52.391, 1.180) | (52.398, 1.210) |
| Boot centre at contact | (52.279, 1.564) | (52.289, 1.595) |
| Requested facing in degrees | 106.205 | 96.241 |
| Achieved step facing in degrees | 106.205 | 103.341 |
| Gaze in degrees | 104.985 | 106.205 |
| Requested swing / prepared speed | 2.7 / 2.7 | 0 / 2.2 |
| Strike already spent | No | Yes |
| Boot marker velocity | (0.564, 2.279) | (2.833, 2.751) |
| Foot velocity used at impact | (-0.754, 2.593) | (2.833, 2.751) |
| Unit normal from boot to ball | (0.231, 0.973) | (0.214, 0.977) |
| Incoming horizontal ball velocity | (0.45255, 1.788) | (0.43341, 2.295) |
| Outgoing horizontal ball velocity | (0.45197, 2.517) | (0.73207, 3.326) |
| Outgoing vertical ball velocity | -0.271 | -0.047 |
| Event speed in 3D | 2.57171 | 3.40596 |

The [contact rule]($EXPERIMENT_CHECKOUT/src/small-match/rules/contact.ts:160) uses the prepared, aligned swing for the first impact.
The strike was planted and had normal alignment 0.86962, above the 0.82534 threshold.
The swing pointed partly left, yet the contact normal pointed partly right.
Projecting the measured velocity change along and across the normal gives goalward components +0.164136 and -0.164725 m/s.
They almost cancel, leaving -0.000589 m/s after rounding.
At the next impact those components instead add to +0.298657 m/s.
The [velocity breakdown](<$PHASE1/keeper/velocity.json>) reads the raw result of the [existing impact function]($EXPERIMENT_CHECKOUT/src/physics/strike.ts:52).
It applies no extra force.

At 3156.000 Vale has sensed contact and is recovering.
His fresh private velocity estimate is (0.452, 1.940).
The [follow-up decision]($EXPERIMENT_CHECKOUT/src/small-match/player.ts:381) requests chase with zero new swing.
The body turns -2.865 degrees in the first physical step.
Its goalward velocity is +0.512 and rotation adds +2.320 to the boot marker's goalward velocity.
A spent swing can still leave a moving physical boot.
The passive contact occurs 0.959 ms into this step, 13.579 ms after the strike.
There was no player or post correction to Vale's body, no ankle adjustment during this sweep and no frame rebound.
The engine uses its achieved step heading when resolving the contact, even though the crossing of the boot and ball paths occurs partway through that step.
See [turn.json](<$PHASE1/keeper/turn.json>) for the before and after states.

### Why Away gets the goal

The [boundary rule]($EXPERIMENT_CHECKOUT/src/small-match/rules/boundary.ts:77) waits for the centre to reach the line plus the 0.11 m radius.
Step 378778, substep 4, starts at x = 52.609444.
At fraction 0.133814 the centre reaches x = 52.61, with the bottom on the ground.
The nearest ball edge clears the near post by 0.50043 m and the top clears the bar by 2.22 m.
Away attacks positive x in this half.
The [scoring code]($EXPERIMENT_CHECKOUT/src/small-match/engine.ts:238) records team 1 and the last toucher home-1, then increments Away's score.
The [contact log]($EXPERIMENT_CHECKOUT/src/small-match/engine.ts:164) separately records the action at each impulse.
There is no evidence of a duplicate kick, premature goal or wrong scoring team in this sequence.

## One change at a time

Each live branch resumes the same pre-decision state at 3150.20.
The command or reading changes only at the named tick or interval.
All players continue to act.
Time differences are relative to the recorded crossing at 3156.484448448459.

| Changed input | Measured consequence | Away goal |
| --- | --- | ---: |
| Only the explanation at 63119 | Every physical step and event matched. | Same time |
| Swing request set to zero at 63119 | Passive touches at 3155.991667 and 3156.000000. | 99.69 ms earlier |
| Facing held for 50 ms at 63120 | All 25 earlier impulses and initial translation matched. The quick touch disappeared. Later contacts occurred at 3156.744676 and 3156.776338. | 312.55 ms later |
| Request current body position at 63120 | The quick touch persisted within 0.003 ms. | 0.49 ms later |
| Miss just the ball sighting at 63120 | The command became hold. The physical impacts matched the braking request while the event action differed. | 0.49 ms later |
| Miss just one Luz update at any of 63081, 63093, 63101 or 63114 | Each separate trial retained a 50 ms memory and every physical step matched. | Same time |
| Omit one Luz track at 63114 | A longer carry toward (47.687, 1.159) won. Vale requested setup with zero swing and never reached the ball again. | 319.15 ms later |
| Omit one Luz track at 63120 | No physical difference. | Same time |
| Luz brakes for 50 ms from 63101 | The gap became 2.612 m. Every keeper motor request and event matched. | Same time |
| Luz brakes for 650 ms from 63101 | He remained visible at 3.288 m from the ball. Vale switched to the former second-ranked carry. Both late contacts were passive. | 180.62 ms earlier |

Holding facing removed the immediate impact with the prior strike intact.
Asking to stop while retaining the turn did not.
This isolates a cause of the rapid follow-up in this state.
It does not establish that the turn caused the goal.
The [motor controls](<$PHASE1/keeper/requests.json>), [private rival controls](<$PHASE1/keeper/pressure.json>) and [live rival trials](<$PHASE1/keeper/opponent.json>) retain the losses as well as the unchanged cases.

### Pressure changes the option and the contact

Braking changed only Away 9's target to his current location for each of 13 decisions.
The private reading changed at tick 63102.
The first keeper motor difference came at 63114 and the first ball difference at step 378718.
Estimated route risk for the original runner-up fell from 0.146 to zero and its utility rose from 0.111 to 1.049.
Its new aim was (51.463, 3.708).
Although the swing was prepared, normal alignment at 3156.026062 was only 0.71839.
The boot deflected the ball passively, then did so again at 3156.050792.
The goal came at 3156.303830.
More room changed how the keeper played it without improving the outcome.

Physically slowing a rival also changes what other players do and which teammates the keeper sees.
For a narrower test I substituted only the keeper's private observation of Luz at 63114 in the original state.
Substituting the original observation reproduced every frame, step and event.
Substituting just the measured position from the brake trial reproduced its alternate carry, later ball states and contacts.
Substituting just the measured velocity kept the pressure score at 0.12987, yet a pass to Home 6 won.
The complete substituted track also selected that pass.
In both pass-plan branches the immediate request was to get behind the ball, no further contact occurred and Away scored at 3156.803600.
The position-only and velocity-only cases are artificial diagnostics.
They show why a single pressure number or a selected action cannot tell us what reached the ball.
See [the private observation comparisons](<$PHASE1/keeper/sample.json>).

### Where a different response still mattered

Removing Luz's track for just one earlier decision at 3154.05 or 3154.65 produced no exit by 3157.
The balls ended at (47.487, -2.142) and (52.127, 4.576) respectively.
The latter branch initially planned a pass to Home 5 but later executed a carry.
Those windows end before a final outcome can be claimed.
Applying the same change at 3155.05 removed all later contacts and conceded at 3156.089114.
These probes locate a useful earlier recovery interval.
They offer no reason to hide a player from perception.

Separately, from each of 24 contacts starting with the shot I let the existing ball solver finish the current fraction and continue for up to two seconds with no more boots.
All 24 paths crossed into the goal.
From the shot the crossing was at 3154.188676, from the first block at 3154.698160, from the earlier carry at 3156.803600 and from the final strike at 3156.821085.
From the last touch the path reproduced the exact recorded crossing.
These are conditional free paths of one ball, not independent observations or live matches.
A free path after the strike differs from holding the facing because the live keeper can reach the ball again.

## Checks and limits

- The [original protocol](<$PHASE1/keeper/protocol.md>) and [selection record](<$PHASE1/keeper/baseline.md>) predate the intervention comparisons.
  The [comparison plan](<$PHASE1/keeper/freeze.md>) fixed the earlier same-player check before it was measured.
  All cases belong to development data.
- The [single 3157 s prefix](<$PHASE1/keeper/prefix.json>) on Node v24.13.0 reproduced all 5,846 ordered events, 24 coaching changes and 3,087 in-play one-second coordinate rows through that point, across half-time.
  The full archived event and path digests were verified.
  I did not rerun the entire 90 minutes.
- The [snapshot code]($EXPERIMENT_CHECKOUT/research/phase1/keeper/checkpoint.mjs) captures the existing match state, all 22 private memories, motor state and both coaches.
  These states are runtime-specific.
  Private readings and 120 Hz positions come from the matched rerun.
  The archive alone records less detail.
- The unchanged continuation matched all 137 decision fingerprints, with 816 step starts and 26 isolated impulses.
  Only events from the preceding interval are cleared at the first resumed yield.
  All contact events matched the archive, and the existing impact function reproduced every raw outgoing state.
  The two-window maximum foot-velocity reconstruction error was 1.02e-13 m/s or less.
- The [opposite-end check](<$PHASE1/keeper/validation.json>) recovered 61 decisions, 360 steps and two isolated contacts from 2434 to 2437.
  Vale's earlier pass at 2435.7349197227986 sent the ball infield at +9.183 m/s versus -0.452 m/s infield for the late carry.
  There was no later contact before 2437.
  Pass completion is unknown.
  This is a different state of the same player in the same match.
- The [archived ledger cross-check](<$PHASE1/keeper/ledger.json>) found four opposite-team last-strike flags among 48 saved configurations.
  In 2204/001 a pass by Away 1 preceded a final receive touch by Home 9.
  In 2205/110 Home 1 touched again after his own carry, and in a separate sequence he made eight touches after Home 4's pass.
  Three of the four ended with a touch by the conceding side.
  The two additional archives were read only, with no simulation or frequency inference.
- The [offline player check](<$PHASE1/keeper/playback-check.json>) exercised the embedded script in a mock DOM at two widths, with 4,152 sample visits, 2,791 automatic playback frames and 190 contact checks including repeated clips.
  The difference between recovered and traced boot-to-ball distance was below 7e-16 m at all 23 keeper contacts in each layout.
  Host [HTML previews](<$PHASE1/keeper/layouts.json>) showed the shot, the touch with its inspector, the missing contact and the goal at 728 or 390 px with no console messages.
  A separate browser runtime and device performance were not tested.
- The film uses 120 Hz ball, keeper, boot and Luz coordinates, with exact inserted impacts and exits.
  Other bodies use 20 Hz samples.
  In-between motion is interpolated for display and secondary coordinates are rounded.
  The pitch symbols are enlarged, the close-view radii use game dimensions, and the net is illustrative.
  The [engine limitation]($EXPERIMENT_CHECKOUT/docs/HANDOFF.md:165) is one effective foot per player with no goalkeeper handling.
  The sweep cannot identify an anatomical foot or a goalkeeper's hands.
- All 59 targeted keeper, engine, goal-frame, full-player, shape, turf and motion tests passed in both [the first run](<$PHASE1/keeper/engine.tap>) and [the repeat](<$PHASE1/keeper/tests-repeated.tap>).
  The [independent rebuild](<$PHASE1/keeper/repro.log>) matched 15 result files byte for byte.
  The contact export was independently re-read and matched all 26 event records.

### Failures preserved

Three early reservations did not start a prefix in time.
A hook count then caught a premature import before any comparison was run.
See [the queue and loading record](<$PHASE1/keeper/queue.md>).
An overstrict expectation of equal event hashes failed when the same impact carried two different action labels.
The corrected test checks each full event hash and separately compares the physical fields.
The original two-second projection cutoff also overshot by up to one step in three censored paths.
The corrected cutoff changed no crossing.
See [correction.md](<$PHASE1/keeper/correction.md>), [horizon.json](<$PHASE1/keeper/horizon.json>) and the stored original source versions.
The first preview mislabeled the recorded play as a comparison.
A later test assumed a decision boundary was the end of the prior step.
All three such contacts actually started the new decision at fraction zero.
The comparison now suppresses any previous swing arrow when paused at a missing touch.
See [film-notes.md](<$PHASE1/keeper/film-notes.md>), [first-screen.log](<$PHASE1/keeper/first-screen.log>) and the per-round [measurement log](<$PHASE1/keeper/feedback.json>).

## Reproduction and review

The assigned [worktree]($EXPERIMENT_CHECKOUT) remains at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The seven tracked changes are exactly the supplied [Joint patch]($PHASE1/Joint.patch).
Only the 22 [research files]($EXPERIMENT_CHECKOUT/research/phase1/keeper) are new to this study.
There are no commits, remote writes, installations, training jobs or changes to the original checkout.
The [coordination reference]($PHASE1/keeper/coordination.txt) was checked read-only.

The [complete patch](<$PHASE1/keeper/keeper.patch>) starts with the 20,524 original Joint bytes and adds the research scripts, HTML template and tests.
The [research-only patch](<$PHASE1/keeper/keeper-only.patch>) is for a base that already has Joint applied.
Do not apply either again in the assigned worktree.
The [packager](<$PHASE1/keeper/pack.py>) checked forward and reverse application in a temporary index and object directory, compared all 29 files with the current worktree and verified an exact return to the base.
See [the final patch check](<$PHASE1/keeper/patch-check.log>) and [source checksums](<$PHASE1/keeper/source.sha256>).

| Input or output | SHA-256 |
| --- | --- |
| Joint.patch | `9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7` |
| Uncompressed Joint 2203 events | `e542a188e0e908c7473d6cadf29fec55425deaba3ad054d3ff31c6a1d5caf46e` |
| Uncompressed Joint 2203 paths | `c1a128ceecf31d2b0e55cba518d31daa5ee4c53698423b71a7c78ac8b537da0c` |
| Complete patch | `655f6817d2d32db3157a26fc229481bbc5ae29d1449e81d9b2e0206e58ce3b4b` |
| Research only | `d8ed2a63cd112fe480bbba84b1910d097825e86d30973a73c0608fc5da007718` |
| Second touch.html | `82bbb75abeebc909b20f22b87787b48c60b9cbc74cc3cd5486fb1a13a5610abf` |

The offline HTML needs only its own embedded data and JavaScript.
The research checks also need the local [receipt directory]($PHASE1/receipts), [original match]($PHASE1/receipts/full/joint/2203), [ledger]($PHASE1/receipts/shot-ledger-1.json), the two factor archives, Joint.patch, the supplied Node version, Git, Python 3 and the [shared limiter]($PHASE1/slot.py).
The [input check]($EXPERIMENT_CHECKOUT/research/phase1/keeper/input.mjs) verifies the exact source and decompressed archive hashes.
The [reproduction script]($EXPERIMENT_CHECKOUT/research/phase1/keeper/reproduce.sh) uses a temporary output directory inside this study and deletes only that directory.
The saved snapshots are [the incident at tick 63004](<$PHASE1/keeper/incident.v8>) and [the first-half control at tick 48680](<$PHASE1/keeper/previous.v8>).
The following commands start from the assigned worktree with the patch already present.

```bash
cd "$EXPERIMENT_CHECKOUT"
K="$PHASE1/keeper"
S=research/phase1/keeper
bash "$K/run.sh" confirm bash "$S/reproduce.sh" check
bash "$K/run.sh" table node --single-threaded "$S/contacts.mjs" --verify
bash "$K/run.sh" tests bash "$S/reproduce.sh" tests
bash "$K/run.sh" source shasum -a 256 -c "$K/source.sha256"
bash "$K/run.sh" evidence bash -euc 'cd "$K" && shasum -a 256 -c SHA256SUMS'
```

The [bundle verifier](<$PHASE1/keeper/verify.py>) checks local links, original measurement versions, archive identifiers, patches, snapshots, film and results with `bash "$K/run.sh" bundle python3 -B "$K/verify.py"`.
The older frozen and checked source lists refer to historical versions saved alongside the corrected files.
Use the final source checksums for the current worktree.
The prefix payload was `node --single-threaded "$S/prefix.mjs"` under the same shared guard.
For an independent full prefix comparison use `bash "$K/run.sh" fresh bash "$S/reproduce.sh" prefix` as a separate budgeted job.
This optional command writes into scratch and compares both snapshots and prefix records.
I used one prefix and the short replays for this investigation.
The separate full-prefix comparison was not run.

### Resource record and integration check

The study began at about 12:28 UTC on 22 December 2026.
The single prefix used 18.68 measured CPU seconds.
The short reproduction job including the page check took 9.67 admitted wall seconds.
Through the read-only coordination check the conservative charge was 64.379 seconds.
See the append-only [job-by-job accounting](<$PHASE1/keeper/cpu.jsonl>) for packaging and final preview charges.
The [local wrapper](<$PHASE1/keeper/run.sh>) enters the shared low-priority slot before the 32 s job watchdog and [31 s payload ceiling](<$PHASE1/keeper/time.py>).
The outer timer includes the queue.
The meter charges the larger of wall and measured child CPU time plus 0.20 s per job, since a shell can under-report child CPU.
It caps admissions below the 100 CPU second assignment.
The [evidence checksums](<$PHASE1/keeper/SHA256SUMS>) exclude the manifest itself and the live append-only job log.

For an integration review, require unchanged trajectory and event hashes with the observer on and off.
Keep the score tied to the actual crossing.
For a future controller test, freeze the first 300 ms after the block, then compare positional forecast error, signed ball speed away from goal, time until the next reachable contact and lost clean outlets against the opposite-end example and fresh allowed cases.
Give the player only the same private sightings and motor limits.
The single selected incident is useful for tracing causes and cannot establish a general football improvement.

# Can the boot reach the ball?

At [2fa2186](https://github.com/tony-ng-vn/Footbal-Manager/tree/2fa2186) the ball reached the recorded XY at **all 85** contacts in the seed 42 minute. The closest visible shoe still fell **25.5 cm short** on the median kick. The character owner's [event-driven reach](https://github.com/tony-ng-vn/Footbal-Manager/pull/53) cut the median absolute error to **1.5 mm**. The ball trajectory stayed identical.

Those visual measurements used the original 145 mm display sphere. [The repeat after PR 58](trace.md#after-pr-58) checks the new 110 mm display and the solver separately, including gaps, overlaps and misses. Each new rig report records both radii in metres.

The [audit](evidence.md) describes the different controllers. [Protocol](protocol.md) records the comparison and the starts set aside. Everything in this directory runs outside gameplay.

[Full-size goals and the first 11v11 recording](eleven.md) compare controlled 22-runner drills with two unfulfilled requests and a double post rebound in autonomous play. [The exact solver trace](trace.md) separates preparation, motion, impulse and the visible boot.

[The independent stroke experiment](stroke.md) makes the effective foot move at the velocity used in the impact. It removed the discrepancy and exposed a loss of power and direction. The experiment stays outside gameplay.

[Can timing alone supply the speed?](feasibility.md) checks acceleration before contact and stopping room on a miss. Twelve of fourteen shots exceeded the available stroke even at the best contact position.

[The run-up](runup.md) tests whether the runner can supply some of the missing speed. Check the effect on support, overrun, direction and reception under pressure before drawing conclusions from the faster ball.

[Making room](clearance.md) tests whether anticipating a collision can keep a runner on the field. A sidestep that helps on empty ground can cost a player the first touch.

[Support and swing](support.md) compares the actual Body Lab and match motors at the same speeds. It also checks how far a planted leg could reach, allowing the ankle to move as the shoe rolls.

[Repeated contacts](load.md) separates sustained pressure from measured clearance and checks the transition from recoil to the next step, including rebounds inside one step.

[Turning and receiving](turn-transfer.md) replays the same requests with a slower body turn, then lets each player react independently. Check which changes follow from the new motion and which depend on new decisions.

[Who touched last?](order.md) checks whether reordering the players changes the ball or the referee's decision. It compares the two largest individual impulses before rounding.

[Two 11v11 sequences](bursts.md) show how a player moving backwards can push the ball without kicking. Measure the separate contributions of the run, turn, swing and incoming ball.

[Receiving under pressure](receiving.md) checks a slower approach with two independent teammates and a live defender. It separates winning the race, touching the ball and keeping it under control.

## Repeat

From the repository root on Node 24 with the project dependencies installed, first run `source cloud/env.sh` on Codex Cloud. Use one worker.

```sh
node research/contact/measure.mjs
node research/contact/measure.mjs --rig --gait-only
node research/contact/measure.mjs --rig
```

The first command measures physical motion alone. The next two use the existing Playwright helper and Match Lab's skinned players, Broadcast camera and projected detail at 1280 × 800, first without and then with the recorded contact cues. Both sample the actual triangles of both boots. A second pass seeks in reverse order and checks the same gaps. The raw per-event measurements are in `artifacts/contact/` as `physical.json`, `gait-only.json` and `surface.json`. One low-priority worker used Chromium 156 and software rendering.

## Same recordings with contact cues at 5eaa8dd

| Situation | Median absolute error to display ball before → after | 95th percentile after | Median absolute error to physical sphere after |
|---|---:|---:|---:|
| 23 kicks | 255.1 → 1.5 mm | 6.4 mm | 29.0 mm |
| 62 passive contacts | 274.1 → 3.5 mm | 18.6 mm | 27.7 mm |
| One running reception, 18 impulses | 122.1 → 25.8 mm | 29.2 mm | 59.5 mm |

The pass and the changing-direction defender measured 0.9 and 5.9 mm from the visible sphere, respectively, with two players, six or 22. Both misses retained the same clearance. All 23 strikes and 49 of 62 touches were within 1 cm of the display surface in the match. An exact overlap is a stricter test than a small absolute distance. The 2v1 replay supplies no boot tracks or match event cues. Its gaps remain large. The character reach starts from an already recorded hit. It cannot show a missed swing, determine which leg supplied force or change the outcome.

## Baseline without contact cues

The [drills](drills.ts) feed the same live motor and ball solver at 120 Hz. Only the initial conditions and movement requests are specified. A pre-window touch supplies the team needed by the live continuation. Ignore the resulting proximity diagnostic. All reported hits are actual impulses. The historical 2v1 trial uses its own unchanged controller and interpolation.

| Situation | What happened | Gap to visible ball at that instant |
|---|---|---|
| Jog, accelerate, cut, brake, attempt, recover | Speed reached 6 m/s. The moving boot struck at 2.53935 s with support code +1. Ball left at 9.53 m/s. | 16.74 cm |
| Same commands, ball moved sideways by 25 cm or 1.5 m | No strike or touch. The entire body path was identical. | Closest over the run 19.57 cm and 118.92 cm |
| Same pass, lateral defender asked to reverse at 2.40 s | Defender touched at 2.89975 s. The first sampled visible overlap was 117 ms later. | 27.21 cm at the touch |
| Same pair with 6 or 22 runners | Exactly the same impacts and ball path. The extra runners changed direction away from the ball. | Same gaps in all three rosters |
| Symmetric challenge | Both boots made contact at 0.43491 s. Changing player order preserved the impulses and ball path. | 28.04 and 28.02 cm |
| 2v1, seed 42 | Pass at 0.984 s and cushion at 2.683 s. The old touch log groups sustained contact. | 34.19 and 37.10 cm |

The moving-pass and defender cases are controlled examples chosen to exercise contact. They give no expected success rate. A 22-player exercise checks compatibility. No autonomous full-pitch match is claimed.

## Seed 42 regression

| Impulses in the minute | Count | Median gap to 11 cm ball | Median gap to 14.5 cm display ball | Display overlaps at impact | Display overlaps within ±150 ms |
|---|---:|---:|---:|---:|---:|
| Powered strike | 23 | 28.35 cm | 25.51 cm | 0 | 0 |
| Other touch | 62 | 30.18 cm | 27.41 cm | 1 | 1 |

Gaps are signed distances from the closest point on either boot triangle surface to the sphere. Both spheres have the same bottom clearance. The larger one has a higher centre. The search begins at the exact event time and checks every 8.33 ms on both sides, stopping halfway to the next hit by the same player. Fast glances may fall between samples. Contacts within a squeeze are correlated. A missing overlap has no measured timing error. It is never counted as zero delay.

The [probe](observe.ts) observes the original effective boot before it yields and repeats the ankle and post restrictions on copies. The replay still matches the uninstrumented minute, digest `d2d8b968161b0f0b`, 1–1. For seven events on an exact physics boundary and two after an in-step rebound, the necessary internal trajectory is ambiguous. Those nine remain in the mesh counts using displayed clearance. They are excluded from reconstructed physical measurements.

## What the replay can tell us

- The time, player ID and ball XY identify the incident. The event's speed is **outgoing ball speed**. In a simultaneous contact two people share that speed. Use the event index to keep their entries distinct.
- For a normal pointing from the foot into the ball, the contact point on the ball is its centre minus the normal times the radius. The match uses a horizontal normal. Comparing interpolation to the reconstructed first sweep, 95% of horizontal point errors were at most 2.3 mm on kicks and 8.2 mm on the 53 measurable passive contacts. Ball height is bottom clearance. Add 11 cm to obtain physical centre height.
- On kicks the median difference between the velocity used for the impulse and the moving disc's velocity was **5.64 m/s**. A motor can prepare power without moving a shoe along that path. Three of 76 measurable contacts had a different support flag from the held snapshot. Neither support nor phase identifies the striking boot.
- Leave the shared replay, action clock, frame hits and saved physical state unchanged. Character can test a visual reach using the available events. Physics must test whether two real moving feet can generate the hit and the corresponding impulse before claiming a side, a normal or a foot velocity. Use the same inputs in a miss and a contest. Keep the ball independent.

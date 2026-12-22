# How the run changes the touch

## Why the two angles looked so different

The old angle switch changed the runner's lateral offset and initial lateral velocity together.
The rest of the formation, passing lane and direction of attack did not reflect across the pass.
Rotating the whole scene for team 1 preserved those relationships.
The launch event matched for every such comparison.
The extra velocity swap used the other opening's velocity with the original body location, leaving the lane, initial facing at that location and players intact.
The other diagonal below therefore begins with the runner moving farther from the line.
A rotation here is a repeated test of the same mechanism.

| Initial offset sign | Velocity setting | Contacts / 64 | Moving at contact | Second actions | Moving with second action |
| --- | --- | ---: | ---: | ---: | ---: |
| -1 | -1 original | 60 | 52 | 42 | 34 |
| -1 | +1 swapped | 58 | 34 | 32 | 10 |
| +1 | -1 swapped | 20 | 16 | 6 | 6 |
| +1 | +1 original | 64 | 14 | 62 | 12 |

The positive original entry had 50 slow successes, compared with eight on the negative entry.
The 12/64 result did not indicate an inability to act next.
At the release decision the mean cross-lane velocities were -2.88 and +0.04 m/s on negative and positive entries.
At first contact mean body speeds were 1.92 and 0.76 m/s.
The existing settle branch supplied a closer target on 2.56 versus 7.94 decisions per opening, respectively.
The marker was sighted during a receiving decision in all 128.
The difference was already present by release, before a new receive request could take effect.

| Marker in the runner's sight | Negative moving sequences / 64 | Positive moving sequences / 64 | All second actions / 128 |
| --- | ---: | ---: | ---: |
| Normal | 34 | 12 | 104 |
| Removed before the first live ball decision only | 6 | 24 | 56 |
| Removed starting at the first live ball decision | 30 | 38 | 72 |
| Removed throughout | 6 | 24 | 56 |
| Opponents physically far away throughout | 10 | 30 | 66 |

The mask only removes a player from the runner's sensor input.
That also removes that player's visual obstruction.
Past sightings still age normally, and restoring a player does not restore their missing velocity history.
The other five brains and physical players remain in the game.
The later mask raised the moving count to 68 while reducing the number of second actions from 104 to 72.
The early mask changed support during the taker's run-up.
Its totals matching the full mask does not establish identical trajectories.
See [diagnostic groups](diagnose.groups.json), [timed masking](isolate.groups.json) and [the original paired views](opening-details.json).

## A moving touch that does not complete the play

Use 9862003, team 0, entry -1.
These times are seconds from the start, distances are metres, speeds are m/s and angles are radians.
At tick 2 home-7 changed the support destination from (-0.50, 7.00) to (-2.679, 6.467).
With the marker hidden until tick 8, home-7 retained the old destination through release and missed entirely.
Home-8 made the same 12.075 m/s pass at 0.357461 s.
The opening on the positive entry produced a 0.656 m/s receipt at 0.872337 s and a real pass at 1.190311 s.

In the negative original, home-7 measured the ball at (-6.52, 7.77) m/s at tick 8.
The private pursuit estimate gave 0.483 s to reach the lane at (-4.066, 4.841).
The body target included the existing half metre along the incoming course.
Forgetting only the previous ball sample at this tick left body and world identical but made the estimate (0, 0).
The runner chased instead of receiving and touched at 1.096750 s without completing the next play.
That intervention changed 16 wins to failures and 16 failures to wins on 128 starts.
Replacing raw ball and other-player velocities while keeping observations fixed produced 16 identical full replays in the independent controls.

| Tick | Body position | Pursuit time | Requested heading | Actual heading before turn | Achieved boot position before turn |
| --- | --- | ---: | ---: | ---: | --- |
| 8 | (-4.046, 5.051) | 0.483 | -0.872 | -0.872 | (-3.789, 4.745) |
| 15 | (-3.834, 5.613) | 0.259 | -1.805 | -1.669 | (-3.873, 5.215) |
| 18 | (-4.059, 5.770) | 0.150 | -2.072 | -2.052 | (-4.244, 5.415) |
| 21 | (-4.421, 5.867) | 0.031 | -2.072 | -2.072 | (-4.614, 5.516) |
| 22 | (-4.558, 5.917) | 0 | -1.781 | -2.072 | (-4.750, 5.567) |

Headings in this table are wrapped into the same turn.
The last fresh marker sight was at tick 17.
By tick 22 the sight was 0.25 s old.
The measured opponent gap had narrowed by about 0.41 m in the preceding 0.2 s to 3.20 m at receipt.
The last fully pre-contact step carried the boot at (-2.681, 1.189) m/s.
At step 132 the boot-to-ball gap was 0.236 m.
The real first contact came at 1.103947 s, tick 22, substep 0, fraction 0.473694, with no swing and the body moving at 2.865 m/s.
The boot was at (-4.754, 5.567) after that step, including any recoil.
The achieved heading there was -2.022, well short of the -1.781 request.
The ball's horizontal velocity changed from (-4.611, 5.490) before the step to (1.265, 1.315) after it.
Outgoing speed was 1.901 including vertical movement.
At 1.308333 s the ball had moved 0.365 m and was 0.663 m from the runner, still going 1.835 m/s.
These are observed endpoints at 120 Hz, not a claim about the exact position of the boot inside the contact solver.

The runner held on ticks 23 to 29 and was stationary at tick 30.
Home-7 then began getting behind the ball for a pass, with no powered request before the next opponent contact.
A control label at 1.800 s preceded a passive touch by away-4 at 1.838176 s under a shoot request.
That was a competing touch, not a successful strike by either player.
A home-7 retouch at 1.901874 s came too late.
The [complete trial](trace-main.json.gz) contains the private states, 20 Hz requests, 120 Hz movement and every event.

## A real lost success

See [the paired decisions and contact samples for 9862012](r4-close-9862012-0--1-start.details.json) and [the full pair](r4-close-9862012-0--1-start.trace.json.gz).
This was team 0, negative entry.
Home-8 struck at 0.357461 s and 11.345 m/s in both arms.
At tick 22 both estimated a 0.035 s pursuit to (-4.418, 6.167), with the same actual marker gap of 3.462 m and fresh sight.
The unadjusted reception clock estimated 0.02751 s.
The new drift estimate moved the tick 21 request from 4.97352 to 4.99104 radians and the next from 4.94693 to 4.95612.
The target stayed (-4.709, 6.573) at tick 22.
The achieved headings at the end of the contact step were -1.33625 and -1.32706.
The measured boot endpoints at step 136 were (-4.10188, 5.71902) and (-4.09831, 5.71989).
At step 137 they were (-4.11740, 5.73109) and (-4.11383, 5.73196).

| Event | Default | Drift |
| --- | --- | --- |
| First contact at tick 22, substep 4 | 1.137291 s, fraction 0.4749 | 1.136935 s, fraction 0.4321 |
| Body and incoming speed | 2.359 and 6.36 | 2.359 and 6.36 |
| Outgoing speed | 1.845 | 1.828 |
| Post-step horizontal ball velocity | (-0.977, 1.523) | (-1.028, 1.467) |
| Gap and ball speed at 1.341667 s | 0.611 and 1.070 | 0.608 and 1.151 |
| Next powered request | Carry at tick 35 | Pass at tick 40 |
| First active strike after receipt | Home-7 carries at 1.927649 s | Away-4 carries at 2.219863 s |

Passive rebounds diverged before the next aim.
Both players tried to get behind the ball for a carry at tick 30.
The original completed a 3.854 m/s carry after 0.790 s and advanced 0.954 m along the aim.
The adjusted runner was still circling at tick 38 and changed to a pass aimed at (0.775, 0.812).
Five powered request ticks did not beat the opponent's 3.510 m/s strike.
Home-7 actually struck the pass at 2.267783 s, 0.04792 s after the opponent.
It fails the uninterrupted test despite the later pass and a control label at 2.208333 s.
The mirrored case lost the same play.

## Checks against a convenient story

- On [fresh 9862406](held-close-9862406-0--1-start.details.json) a zero-swing receipt at 1.244501 s and 3.133 m/s led to a 3.717 m/s carry after 0.554 s with 0.889 m directed travel.
  The default lost to a rival touch at 2.020490 s followed by rival control.
- On [fresh 9862419](held-close-9862419-0--1-start.details.json) both sequences failed.
  The adjusted ball left at 4.327 rather than 1.398 m/s.
  Away-4 struck at 1.924226 s after six carry-request ticks by the runner.
  A zero count of lost successful sequences can hide a worse failure.
- In [the slide example](r4-pressure-9862209-0--1-retreat.details.json), after the trial touch the boot travelled 0.210 m while the body displaced 0.028 m.
  The default boot moved 0.140 m with 0.036 m of body displacement.
  Both players later passed, but neither receipt met the moving threshold.
  This measures one effective horizontal contact point and cannot diagnose literal foot skating.
- With [the retreating marker on 9862200](r5-pressure-9862200-0--1-retreat.details.json), extra travel changed first body speed from 0.298 to 3.000 m/s and the rebound from 0.628 to 2.724 m/s.
  The original pass at 1.339292 s advanced 1.772 m along its aim.
  The trial only requested power at tick 46 and did not complete a strike before the cutoff.

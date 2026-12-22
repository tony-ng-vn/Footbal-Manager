# Two players were already trying to kick

I replayed the four new alerts from the [full-match screen](full-check.md) through one more frame after the fastest 50 ms sample.
The incoming ball, player requests and actual impact state matter more than the peak speed alone.
There was a physical reason to expect a fast reversal.
There is still a major gap between the foot used for the impulse and the marker used for collision.

| Version, seed and player | Incoming speed | Speed after impact | If ball at rest | If using marker velocity | Foot speed in impulse | Moving marker |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Joint 2201 Away 8 | 0.90 | 17.26 | 16.89 | 0.41 | 12.00 | 0.29 |
| Joint 2203 Away 11 | 15.17 | 18.95 | 14.24 | 8.65 | 10.22 | 0.56 |
| Forecast 2203 Away 7 | 0.53 | 17.04 | 16.87 | 0.65 | 12.00 | 0.32 |
| Forecast 2204 Home 10 | 8.96 | 17.51 | 15.14 | 6.50 | 11.00 | 1.26 |

All speeds are in m/s.
Forecast means the single change to the private prediction of a stopping ball.
The two hypothetical columns each change one input to a single isolated collision.
The moving marker includes the body's translation and turn.
It does not include a geometric swing through the ball.
A powered kick instead supplies the prepared scalar swing along the facing direction at src/small-match/rules/contact.ts lines 166-174.
Using just the marker velocity would remove the kick in practice.
A useful replacement has to move a real foot through a reachable arc at the right time.

## Sub-millisecond returns

- In Joint 2203 Home 2 passed at 4964.387199762 s.
  Away 11 struck at 4964.387546660 s, 0.347 ms later.
  Both commands were decided at 4963.35 s, over a second before the first impact.
  The opposite player did not have to notice the first pass in 0.347 ms.
  Over that interval rolling slowed the ball from 15.16908 to 15.16617 m/s.
- In the end-forecast-only version of 2204 Away 9 passed at 1760.401338991 s.
  Home 10 struck 0.308 ms later.
  Both decisions were at 1760.15 s.
  There were 50 contact records in this 1.15 s window, 47 passive.
  The sub-millisecond gap and that repeated contact problem are different questions.

The [first test](speed-score-first.py) expected the next incoming speed within 0.05 m/s of the previous outgoing speed in these short intervals.
That test failed for 2204.
The first impulse sent the ball down at 0.38755 m/s from ground level.
A turf impact and friction reduced the speed from 9.18764 to 8.96434 m/s.
Forcing the incoming vertical component to zero in an isolated comparison gave 9.17746 m/s instead.
I kept the failure and replaced the speed shortcut with a stricter check of every position, velocity and spin component across the intervening time.
The largest errors were 1.74e-17 in Joint 2203 and zero in forecast 2204.
See [the two bridge tests](speed-between.json) and [the original turf code under test](speed-between.mjs).

## Limits of the result

All 56 eligible impulses in these selected windows were single-constraint contacts.
The event and coach prefixes match the saved matches.
The [independent calculation](speed-score.py) checks the force direction, angular impulse, friction cap and restitution against the incident state.
It derives effective recoil from the ball impulse and the assumed foot mass of 2.5 kg.
The pair of ball and effective foot lost 17.67, 53.64, 16.36 and 23.01 J at those four named peaks respectively.
This calculation does not measure work by the player, prove energy balance across successive steps or check the separate multi-boot solver.
No conclusion about the rate of occurrence follows from four extremes.
The [earlier support-line audit](rapid-notes.md) found the same gap between the marker and the kick.

See [plan](speed-check-plan.md), [temporary observer](speed-check.py), [time-step check](speed-between.py) and [all measured groups](speed-score.json).
The check scripts without the save flag replay and compare the existing evidence.
Each uses the current clean review checkout to export a disposable source directory.

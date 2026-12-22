# What the receiver tried to do

Times starting with + are seconds from the physical reception.
The release event number is the index in that opening's ordinary event array.
The [two decision records](decisions.csv) include every 50 ms instruction through four seconds, with the two preceding frames, gaze, leg preparation, velocity, aim, target and event times within each interval.
Use the [first choices](held-menus.txt), [exit directions](exit-audit.json), [changed plan directions](exit-plan.json) and [physical response timings](response.csv) alongside them.
The response timings are descriptive checks at display precision on the saved cases only.
The experimental player never reads those files.

## A genuine moving continuation already works

In [9892502 with ends reversed, event 33](case-via-9892502-flip-33.json.gz), Home 11 received at 17.360417 s.
A fresh rival was 4.65 m away.
At tick 348 the ball was 0.642 m from a player doing just 0.525 m/s.
The short carry required a 5.5 degree change from the body and gaze, and a 7.9 degree change from the ray to the ball.
There was no need to circle.
The player requested a 2.7 m/s swing from an unspent leg with zero preparation steps.
At tick 351 there were 18 steps of preparation at the start of the interval.
The physical strike came in substep 3 at fraction 0.610, at +0.220 s.
It sent the ball out at 3.989 m/s.
Home 11 struck a second commanded carry at +1.388 s at 3.285 m/s and regained control at +1.665 s.
Over the measured second, the player moved 2.540 m and the ball 2.200 m.
Their maximum gap was 1.095 m.
Both versions executed the same play.
The simple line predicted 0.190 s to the first strike from the decision, within 0.011 s of the observed delay.
See the [stock angle calculation](exit-stock.json).

In [9892508 with ends reversed, event 29](case-via-9892508-flip-29.json.gz), Away 7 was moving at 2.90 m/s, with a rival 1.78 m away whose track was 1.35 s old.
There was a hold, another passive contact at +0.384 s, a change of aim and eventually a pass to Away 8 at +2.716 s.
Away 8 touched at +3.246 s and controlled at +3.868 s.
The receiver moved 1.34 m, the ball 2.67 m and nearest-rival clearance increased by 1.91 m.
The largest gap was 1.30 m.
Both versions count as escapes even though neither reached two metres of body movement.

## The new gain required abandoning the new aim

[Away 8 at 34.217015 s, 9892516 event 56](case-via-9892516-base-56.json.gz) saw Home 10 at 3.85 m and Home 11 at 4.34 m.
The outgoing ball and the first measured velocity pointed 171 degrees apart at tick 685.
The reading still included part of the incoming journey.
The next reading agreed in direction to the accuracy of the saved samples.
This disagreement occurred on both a success and failures elsewhere, so it does not identify the cause by itself.

The ordinary pass needed a 73.4 degree turn.
The revised price for that pass rose when forecast time increased from 0.374 to 0.405 s and estimated risk went from 0.207 to 0.258.
A proposed carry requiring a 165.9 degree turn won instead.
Both initially asked to move to the same place with zero swing.
The target or facing first differed 50 ms later, the sampled bodies 100 ms later and the balls 500 ms later.
The two private choices had different commitment ends at ticks 700 and 703.
The ordinary pass at +0.492 s reached Home 11 at +1.474 s.
The experimental player reconsidered at tick 706, passed at +1.352 s, and reached Away 7 at +2.352 s.
Away 7 controlled at +2.558 s and again at +4.041 s, then passed.
Home 6 made a passive touch at +4.644 s.
The measured gain is a stationary turn and a later valid pass.
The carry chosen at tick 685 never became a strike.

## The quick pass that worked and still lost

[Home 6 at 5.440159 s, 9892512 event 3](case-via-9892512-base-3.json.gz) was almost stationary.
At tick 110, gaze and torso pointed together, the ball was 0.663 m away and the gap was opening at 0.894 m/s.
The closest actual rival, Away 8, was 4.55 m away, last seen 0.25 s ago.
The closest freshly seen rival was 13.82 m away.
Neither leg state nor incoming ball differed.

Home 6 wanted to carry almost straight toward the opposing goal.
That direction was 94.6 degrees from the player's facing.
The target lay 0.740 m back along that intended line.
The body moved 0.183 m back over the next 200 ms to get around the ball.
Home 6 later chose a pass at tick 136 and struck it at +2.275 s.
Home 10 touched it at +3.542 s and the team retained it.

The route estimate increased the original carry setup from 0.456 to 0.614 s.
The alternative pass to Home 4 needed only a 7.1 degree turn and a 0.177 s setup.
The target projected 0.352 m along that line.
Home 6 moved 0.146 m along it in 200 ms.
The 6.376 m/s request began with zero preparation and the same supporting leg.
At tick 113, 18 steps had passed, the available swing was 6.0 m/s and the gap was closing at 1.059 m/s.
The strike came at +0.257 s in substep 5 at fraction 0.660.
The ball left at 9.076 m/s.
Home 4 touched at +0.962 s, controlled at +1.243 s and passed at +1.847 s.
Away 8 intervened at +2.213 s and controlled at +2.468 s.
That is a loss of retention after a real delivery.
It repeated with ends reversed on a related start.

## Other failures that must survive a summary

- In [9892513 event 57](case-via-9892513-base-57.json.gz), a second passive touch at +0.045 s was common to both arms.
  At the changed decision Away 11 was freshly seen only 0.642 m from Home 8.
  The new carry was struck at +1.514 s.
  A chase with residual power struck at +2.826 s, then Away 11 touched at +3.301 s and controlled at +3.510 s.
  The ordinary player passed to Home 6, who controlled at +3.910 s.
- In [9892500 with plans exchanged, event 62](case-via-9892500-swap-62.json.gz), Home 2 changed from preparing a pass to a carry at tick 520.
  The sampled movement requests stayed identical for 250 ms.
  Home 2 chose again at 543, then struck two commanded carries at +1.536 and +2.170 s.
  This is a genuine stationary gain following a later decision.
- In [9892514 with plans exchanged, event 26](case-via-9892514-swap-26.json.gz), Home 2 made two commanded carries at +0.406 and +1.094 s, then passed at +3.017 s.
  Home 8 touched at +3.631 s without settling it by four seconds.
  Away 10 struck a carry at +5.163 s.
  That is why the longer danger check matters.
- In [9892516 with plans exchanged, event 9](case-via-9892516-swap-9.json.gz), the earlier pass tried to reach Home 8 while Away 11 was 1.99 m away.
  The player ran 2.341 m, but the ball got 4.666 m away.
  Away 10 touched at +1.301 s and controlled at +2.067 s.
  The original stationary turn reached Home 7, who controlled at +3.084 s.
  This is the only extra two-metre run in that setting and it fails.
- Reversing ends also introduced danger in 9892507 event 67 and 9892517 event 31.
  In the first, a new pass reached Away 9 at +1.396 s instead of retaining the ball.
  In the second, a carry reached Away 8 at +1.604 s and the opponent controlled at +1.809 s.
  The original reached Home 9 and already had a later danger at +5.167 s.
  See the [full reversed-end ledger](held-flip-changes.csv).
- The other two losses of valid continuations with plans exchanged were not confirmed opposition wins inside four seconds.
  In 9892502 event 64 the first carry had no confirming retouch inside the window.
  In 9892517 event 13 the new pass still reached a teammate but retention was unresolved.
  See the [full exchanged-plan ledger](held-swap-changes.csv).

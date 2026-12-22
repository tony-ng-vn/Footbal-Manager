# What remains separate

The physical solver and tactical code were inspected at fa0d8af.
The actual turf update in src/small-match/turf.ts already chooses zero speed at its own stopping time.
That code includes sliding, rolling and drag.
None of it sets the assumed 1.5 m/s^2 in a player's forecast.
The pass estimate in src/small-match/perception/reach.ts prices a different motion.
Its range and calibration questions from the older reach study remain separate.

The interception loop in src/small-match/player.ts tests a reachable moving sample before it tests for rest.
For example, the synthetic 0.21 m/s ball is predicted to stop near 140 ms.
A runner at 148.33 ms can reach the first stopped sample at 150 ms.
Both sources return 150 ms.
A runner at 158.33 ms cannot.
The original returns 159.375 ms and the correction restores the direct time.
This is a limit of the existing sampling policy rather than a reason to change its order.
The untimed drill and early line-exit cases remained identical in the synthetic comparison.

The final mechanical target, release, follow, keeper projection and close-down uses of roll consume position.
The full-match support controller projects the next touch for speed above 3 m/s.
At such speeds the private stopping time exceeds 2 s.
The first possible stopped sample would already be at the final 2.1 s pursuit sample, whose termination does not depend on velocity.
The main teammate comparison and a remembered sensor estimate do depend on the velocity.
The receive policy requires speed above 1.5 m/s before calling the directional reception estimate.
A player's actual touch still requires the independent boot and ball solver.

Two arithmetic limits were retained.
At one representable time before the computed stop the original velocity may already have rounded to zero.
Splitting an interval can also give the second call a slightly different speed and stopping time.
The corrected rule uses each call's own endpoint.
It does not recover an earlier observation or smooth decisions across calls.
The recorded examples in boundaries.json and races-final.json are numerical diagnostics.

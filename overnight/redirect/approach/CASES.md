# What changed at the foot

These are small decision and event records from replays.
No original recording was opened or replaced.
[The index](replays.json) identifies the sample, branch, time, substep, fraction, next play and content digest.
Each file includes the starting roles by ID, the receiver's private reading at the first changed decision and just that receiver's approach at 20 Hz.
The `approachColumns` field defines each row.
Physical contact records include the unmodified request, foot and root position, incident and exit velocity, prepared state and actual power.
Times are in seconds, positions in metres, speeds in metres per second and headings in radians.
A zero-based 120 Hz step s with fraction f gives time (s + f) / 120.
Tick t contains steps 6t to 6t + 5.
The incoming release, first change and first positive request can occur at three different times.
The prefix hash covers the prior frames with requests, events, coaching changes and frame hits.
Replay also asserts the same private view and unchanged other 21 requests at the first changed tick.
Each of the four arms starts at kickoff and gets the same seven-second release window.

## A real gain on inspected development

[Development gain](gain-replay.json) uses 9880407 at release tick 99.
Away-11, an inside player, passed to away-6, the pivot.
At tick 112 (5.60 s), away-6 selected back away-5 from a 0.10 s old track, kept the receiving orientation and shifted toward the plant.
The first positive request came at tick 121 (6.05 s).
At step 760, tick 126, substep 4, fraction 0.6573345229899826 (6.338811121024917 s), away-6 redirected a 6.177 m/s ball at 11.173 m/s through 90.95 degrees.
The chord turned 82.54 degrees.
Away-5 reached it 8.102 m away at 7.251585773469508 s and struck a pass at 9.550278267086703 s.
Ordinary away-6 received and passed later than that first contact.
The prior arm missed and home-10 carried.
Without power, away-6 met the ball at exactly the same time and turned it just 7.88 degrees before home-10 carried.
This is the predeclared development fallback for the gain example because the fresh option earned zero strict gains.

## First new loss on the pilot

[Fresh loss](loss-replay.json) uses 9889006 at release tick 80.
Home-7, the winger, passed to pivot home-6.
At tick 93 (4.65 s), home-6 picked the currently sighted home-4 and began preparing.
He asked for power at tick 104 and withdrew at 109 as the lane became unsafe.
The boot had 7.148 m/s at withdrawal and 6.648 m/s at contact.
The actual command was receive, requested swing zero.
The unpowered contact came at step 654, tick 109, substep 0, fraction 0.8180839702281306 (5.4568173664185675 s).
It was a passive touch, leaving the ball moving at 5.263 m/s.
Away-8 passed at 8.216764804032406 s.
The same loss with no power at any point rules out residual swing as a necessary cause here.
Ordinary home-6 received at 5.395355834545572 s and passed at 5.903353196502786 s.
The prior arm also lost this play.
It is a new loss relative to ordinary play.

## The fresh pass we gave up

[Foregone outlet](foregone-replay.json) uses reference 9889000, release tick 81.
The prior and guarded choices began at tick 89 for home-6 to home-3.
At tick 94 the guarded player withdrew.
His two projected gaps were 213.44 and 238.13 mm against 210 mm available.
Ordinary steering from this posture projected 195.0 mm.
He received and carried.
The prior approach actually powered up at 98 and redirected at step 625, fraction 0.2617434607076557 (5.21051452883923 s).
The impulse and chord turned 134.48 and 130.51 degrees.
Home-3 reached the 11.92 m pass and passed at 6.446192250250581 s.
This is a foregone option under a different approach.
The earlier orientation change means we cannot conclude that overriding the later veto would have achieved the same result.

## The fresh reception we protected

[Saved incoming ball](protected-replay.json) uses reference 9889006, release tick 376.
Away-7 prepared for away-8, who was the actual sender.
The player could not look up that identity from the release.
He began at 398 and withdrew at 400 before loading.
Projected gaps were 211.64 and 253.00 mm.
His receive at step 2437, fraction 0.8096984020521225 (20.3150808200171 s) preserved a pass at 21.128235723621664 s.
The prior arm's first foot came only at 22.204057965735913 s, more than three seconds after release at 18.840657927916364 s.
That late strike was a new pass.
The saved ball was moving at only 2.87 m/s and the proposed outlet was the sender.
It earns no onward credit.

## Other pilot outcomes

- On reference 9889006 at release tick 459, away-2 turned down the plan after one observation and no power.
  He still received, but home-11 carried next in place of his own carry.
- On reference 9889007 at release tick 280, away-8 stepped toward a feed addressed to away-7.
  He cancelled before loading when contested.
  The ordinary passage was unresolved and home-10 passed next on the new branch.
  The original named delivery failed in both.
- On 9889007 with the lower away line at release tick 399, home-11 did send the first ball 14.07 m to home-5, who carried next.
  The impulse turned 155.02 degrees and the chord 152.87 degrees.
  Both exceed the frozen limit.
  The prior controller also produced that play.
- On reference 9889004 at release tick 212, home-4 reached home-6 over 4.86 m at 140.97 and 139.30 degrees.
  Home-9 played next.
  The two remaining moving first strikes on 9889002, release ticks 80 and 286, had no next foot in the scored passage.
  The latter aimed at the original sender.
- On 9889003 at release tick 476, the prior arm's home-2 could still produce a physical strike on a receive command after withdrawing.
  It carried 3 m/s residual boot speed and zero requested swing.
  The original command disqualifies the strike from any redirect credit.

[All feed and arm records](pilot.csv) include failures, cancellations, player IDs, attack or recovery timing and the next opponent strike.

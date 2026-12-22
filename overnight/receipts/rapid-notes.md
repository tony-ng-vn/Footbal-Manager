# Why a 12 m/s kick can return a ball at 21.96 m/s

In one game on the frozen support-line build, two opponents both meant to strike before either touched the ball.
The second struck a fast incoming pass.
The solver did account for that speed.

| Seed and second | Incoming m/s | Ball after, m/s | Same strike, ball at rest | Using marker velocity | Solver foot m/s | Marker m/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2203 at 2697.745863, Away 7 shoots | 15.16 | 21.96 | 16.81 | 9.62 | 12.00 | 0.73 |
| 83167 at 3075.768608, Home 1 passes | 13.31 | 18.90 | 14.58 | 7.22 | 10.79 | 0.82 |
| 2201 at 5044.996050, Away 9 shoots | 0.64 | 17.07 | 16.81 | 0.48 | 12.00 | 0.14 |

Speeds after impact include the vertical component.
A 50 ms horizontal position sample gave 21.57, 18.36 and 16.95 m/s respectively.
Using the ball at rest sets both linear and angular velocity to zero while preserving geometry and foot velocity.
Using marker velocity preserves the actual incident ball and changes only the foot velocity supplied to impact in an isolated copy.
These are single-impulse comparisons.

Home 5 passed at 2697.7449422973423 and Away 7 hit back at 2697.7458625504064.
The unrounded gap is 0.920253 ms.
The rounded provisional time in the [plan](rapid-plan.md) was 0.921 ms.
These are distinct single-foot solves inside step 323729.
Away 7's chosen action dates from 194.94 ms before the pass.
In 83167 the goalkeeper's pass was chosen 14.49 ms before the shot and hit 4.12 ms after the shot.
Those impacts straddle a physics step.
In both sequences the two strikes share a decision tick.
Neither second player had an opportunity for a fresh decision after the first impact.
The 2201 comparison has just one contact in the cut.

## Check against the motion equations

All 13 contacts in the three cuts had one constraint and one impulse, with no frame collision.
I took the change in ball momentum and worked backwards to the equal and opposite response of the implied 2.5 kg foot.
The shell's angular momentum and the normal rebound matched the impulse, tangential impulse stayed inside the friction limit and the total energy of this hypothetical pair decreased.
The maximum normal-speed residual was 1.07e-14 m/s and maximum angular momentum residual 2.78e-17 kg m^2/s.
At the fast shot in 2203 the ball gained 61.27 J, while this implied pair lost 50.40 J.
If the same impulse had come from a 2.5 kg foot moving like the contact marker, the implied pair would instead have gained 83.07 J.
That substitution is an inconsistency test, not a measured creation of energy in the game.

In src/small-match/rules/contact.ts lines 158-172 the player facing and achieved swing set the powered impact velocity.
The marker sets when the ball can be hit.
In a real body the foot has to travel through the contact, support the impulse and recover in time for its next action.
The marker itself has no such stroke.
A 12 m/s anatomical foot could be plausible.
The current match never demonstrates that this foot arrived like that.
The hypothetical opposite impulse is reconstructed here, not read from the body solver.
The comparison cannot establish whole-body momentum balance, an actual boot mesh overlap or the validity of a multiple-boot squeeze.
It gives no reason to clamp ball speed to a stationary kick result or to change restitution based on these examples.

## Reproduce

Use the [manifest](full-line.json) with just the support-line patch on fa0d8af.
The [three read-only replays](rapid-read.mjs) require the original checked paths, Node 24 and their full match records.
From the line worktree, run node --single-threaded /absolute/path/to/receipts/rapid-read.mjs SEED without --save for 2203, 83167 and 2201 in turn.
They assert identical event prefixes and coaching changes, including 5686, 5940 and 9289 events respectively.
The saved copies were made with --save.
Run python3 -B rapid-score.py in this directory to check the frozen inputs, event files, friction and energy calculations and the exact [result](rapid-score.json) again.
The selected three maxima are not a random sample.
A useful further check is whether an anatomical receiving boot can get to the ball through the other player's leg in either of the two contested examples.

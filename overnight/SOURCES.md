# Reading that changes an experiment

## Pressured reception

The [dynamic receive-to-pass study](https://www.sciencedirect.com/science/article/pii/S3051268926000516) describes 145 retained trials and associates foot approach, posture and rebound with time to pass.
This is evidence from the indexed publisher abstract, not its raw recordings or a causal law.
Measure approach speed before the ball arrives, the rebound vector, and time until the same player next strikes.
Include intercepted deliveries and timeouts separately so an average over successful attempts cannot hide a new failure.
Avoid rewarding the player just for a prolonged trap.

The [Japan Society of Mechanical Engineers trapping study](https://www.jstage.jst.go.jp/article/jsmeshd/2017/0/2017_B-15/_article/-char/en) discusses effective leg mass and relative speed for trapping.
It supplies a hypothesis for testing with a compliant ankle.
It does not give this simulation an individual skill multiplier or a calibrated cutoff for changing behavior.
Check incoming speed continuously and mirror the foot before attributing an improvement to the body.

## Repeat contact

[Box2D's collision documentation](https://box2d.org/documentation/md_simulation.html) explains how suppressing restitution at low collision speeds can reduce numerical jitter.
[Erin Catto's solver comparison](https://box2d.org/posts/2024/02/solver2d/) describes bounding accumulated impulses and allowing corrections to previously applied impulse.
Compare the first impact and sustained support separately.
Repeat with reversed ordering and smaller intervals and measure velocity, spin, separation, transferred work and bounce count.
Merging contacts in a log would conceal the very artifact at issue.
A moving surface can do work, so a faster ball by itself is insufficient evidence of numerical energy creation.
These techniques do not require a second game physics library.

## Movement and external baselines

The [AI4Animation motion phase examples](https://github.com/sebastianstarke/AI4Animation/blob/master/AI4Animation/SIGGRAPH_2020/ReadMe.md) use asynchronous local phases for different body parts.
The basketball training data are unavailable in that repository.
We can test relative timing of a loaded support leg and a moving contact leg against an existing rig without claiming to have reproduced a trained controller.

[DeepMind's soccer example](https://github.com/google-deepmind/dm_control/blob/main/dm_control/locomotion/soccer/README.md) exposes team size and contact options.
Borrow the control design by making the smallest opponent interaction work and comparing it with a motion-matched no-contact case.
Do not introduce another runtime or equate the example's walkers with this game's footballers.
These are candidate tests that still need results.

## What the pressure is doing

[FIFA's central midfielder practice](https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/position-specific-training/individual-actions-developing-central-midfielders.php) changes which defender presses and asks the receiver to use the available side.
Recreate the information challenge with the pass held fixed.
Move a defender from one side to the other while holding distance constant, then obscure the cue.
A visible cue may justify a changed first touch.
An unseen change must not affect a player's decision until legitimate evidence arrives.
Only the decision has that restriction, since a real collision can always interfere.

[Pressing Intensity](https://arxiv.org/abs/2501.04712) uses movement as well as positions when describing pressure.
For the next comparison, use a retreating opponent at the same separation as the presser.
Report the vector of approach and time until a credible physical challenge on the ball.
Distance alone cannot validate that interaction.

## Commitment with an exit

[The HELIOS receive intention](https://github.com/helios-base/helios-base/blob/master/src/player/intention_receive.cpp) has separate reasons to stop a run such as the expiry of a time budget, being able to play the ball, a missed update or arrival at a target.
Test if supporting players keep re-selecting an expired destination just after reaching it.
A good fix should leave the player able to slow down in useful space, respond to another available lane and cover after a visible turnover.
Use locally available observations and the actual physical stopping time.
There is no reason to copy a simulator's exact distances, code or clock.

## Pass loss and progression

[Spearman's potential pitch control model](https://static.hudl.com/craft/downloads/SSAC2018_Beyond_Expected_Goals.pdf?mtime=20180327111214) treats reaching a ball and controlling it as different questions.
An estimated arrival cannot determine the result of a challenge.
Log predicted times and initial movements on common observed inputs, then compare the actual foot, controlled action, and eventual loose ball or retained possession separately.
Use the simulation's sustained proximity flag as a diagnostic.
An immediate one-touch pass may lack that flag.

[Bischofberger and Baca's accessible-space implementation](https://github.com/jonas-bischofberger/accessible-space) distinguishes expected completion from the attacking options a pass opens.
Keep risk and progress separate in every team breakdown.
A side can complete more passes by becoming less ambitious.
A side can also win a touch while losing access to the next pass.
Those are tests we can run with the existing replay logs.
We did not install the package or treat model probabilities as ground truth.

## Timing a moving strike

[B-Human's walk-kick controller](https://docs.b-human.de/coderelease2024/motion/motion-walkkickengine/) checks whether the walking phase and relative ball position permit the intended movement and can use a preparation step.
The useful idea here is to ask whether this particular foot can still get there before acting.
Try a matched no-launch, a fixed launch, a launch chosen from observations and the same launch on a changed delivery.
A robot's tolerances, postures and speeds cannot be assumed appropriate for a human.
This is a design reference, with no robot code or constants imported.

[SMGDiff at ICCV](https://openaccess.thecvf.com/content/ICCV2025/papers/Yang_SMGDiff_Soccer_Motion_Generation_using_Diffusion_Probabilistic_Models_ICCV_2025_paper.pdf) describes correction of generated movement at ball interactions.
A similar cue can help find a defect in an animation after the event.
A controller in this game cannot access the future change of ball speed to decide how to achieve it.
Measure a predicted contact, the realised impulse and the visible boot gap separately.
Keep a near miss just as visible as a hit.

## Why we should retain some sharp turns

[Dos'Santos and colleagues](https://doi.org/10.1080/02640414.2022.2109355) classified turns in 18 matches of one English league team by entry speed, turn angle and position.
Their abstract reports a substantial share of sharp turns in the movement sample.
They counted discrete events under their own definition.
Do not compare those event totals to overlapping two-second isolated windows in our audit.
Separate an unprompted return from a braking and reacceleration response after a visible loss of the ball.
A controller that rounds off every sharp movement may produce new failures in marking, pursuit and ball reception.

## A defender has to do something

[Field location and player roles in 1-vs-1 football](https://pubmed.ncbi.nlm.nih.gov/28688301/) looks at angles and distances to the goal in different parts of the pitch.
The group consisted of 15 youth players from one team.
Use the comparison idea, keeping the incoming ball and initial distance fixed while changing approach angle and goal direction.
It supplies no speed threshold for professional players.

[DeepMind's bipedal soccer study](https://deepmind.google/research/publications/31284/) puts two physical robots into a simplified one-on-one game.
A relevant engineering test is whether the opponent can actually change what happens after the first movement.
Keep the same motor constraints for each runner.
Exchange roles, reverse order, preserve interceptions, retain a wide miss and stop measuring as soon as an unmodelled body collision makes the continuation invalid.
The miniature robots and their policy weights are outside the scope of this trial.

Individual loss after a pass is distinct from the first opposing touch.
The independent first-minute audit in receipts/delivery-notes.md found 98 opponent-first contacts without a measured loss in the four-second window.
A contact can be a graze, a shared contest, a failed recovery or a possession change.
Record which occurred before scoring a duel.

## When two matches stop being a paired play

[Glasserman and Yao](https://business.columbia.edu/faculty/research/some-guidelines-and-guarantees-common-random-numbers) discuss the limited conditions in which using the same random numbers guarantees a less variable comparison.
The reviewed 11v11 formation uses a seed for the opening and starting positions.
It provides a strong control at kick-off.
It does not keep two mid-match decisions in the same physical situation.
In the matched runs, record when the first event coordinate changes, when the next actor or action changes, and when the sampled positions have drifted by metres.
Test a particular passing decision on a shared history, and report whole-match variation at the fixture level.
Do not call a changed last score an effect of one technique.

## Why more collision iterations cannot be the only fix

[Zhou and Kadanoff](https://arxiv.org/abs/mtrl-th/9604003) study the finite-time collapse of a sequence of three-particle impacts.
[Luding and McNamara](https://arxiv.org/abs/cond-mat/9810009) describe issues with instantaneous binary contacts and investigate accounting for the finite duration of physical contact.
These are granular models.
We have no measurement authorizing their parameters for boot leather or a football.
The independent unequal-mass calculation, controls and actual trajectory comparison are in receipts/pinch-plan.md.

[Drake's compliant contact guide](https://drake.mit.edu/doxygen_cxx/group__compliant__contact.html) describes pressure starting at zero on an undeformed surface and growing with compression.
[MuJoCo's solver parameters](https://mujoco.readthedocs.io/en/3.3.7/modeling.html#solver-parameters) give a reference for specifying normal response by its time constant and damping, with limitations.
A useful test separates actual surface contact and stored compression from apparent proximity, and then checks momentum, energy and the time of the next separate contact.
A small gap cannot serve as unpaid support.
A sustained load is not a new tactical decision on every solver iteration.

## How long can a real foot load the ball?

[Shinkai and colleagues](https://pubmed.ncbi.nlm.nih.gov/19276844/) studied 11 footballers doing maximal instep kicks using two cameras at 5000 Hz.
They measured a contact duration of 9.0 +/- 0.4 milliseconds and described the foot moving under the reaction force.
A single 120 Hz step is 8.33 ms.
A cluster of dozens of solved impulses inside a step cannot be interpreted as separate football actions.
This result does not determine the duration of a passive, off-centre or simultaneous two-boot squeeze.

[Mills and colleagues, Figure 2](https://pure.hw.ac.uk/ws/portalfiles/portal/146450255/ISEA_2024_paper_53_1_.pdf#page=3) show the extreme example force traces from a plate experiment with 12 size-five balls.
Reading the axes approximately, the two 6 m/s examples end around 9 to 10 ms and the two faster examples around 8 to 9 ms.
The caption labels the faster comparison 19 m/s and the method describes about 20 m/s.
These are four examples on a rigid plate at controlled inflation.
Do not hardcode 9 ms as an exclusion period or use their peak forces for every boot.
Use finite duration as a hypothesis and challenge clean rebounds, late secondary impacts and time refinement separately.
The three-page file I inspected had SHA-256 a50d6bb94763467c01a82343c177fcddca8446fc49f569fdb99ac925b73abad6.

## Multiple contacts must permit genuine breakaway

[Smith and coauthors](https://www.cs.columbia.edu/cg/rosi/) discuss the different failures of pairwise impulses and simultaneous constraints, including lost symmetry, conservation and failure to release.
This prompted a separate check of a real toe striking downward onto a grounded ball and a case where the second toe reaches an already free ball.
See receipts/pinch-floor-plan.md and its scripts.
Preserving a later crossing matters as much as preventing excessive overlap.

[AutoSoccerPose](https://github.com/calvinyeungck/3D-Shot-Posture-Dataset) provides 2D annotated broadcast shots and 3D poses lifted with MotionAGFormer.
The recordings could help assess coarse body postures for different shot styles.
They cannot serve as a measured 120 Hz contact or acceleration reference.
I examined the method and archive format only.
I did not fetch the shot archive.

## Seeing an outlet and executing a rapid pass

In [Don't Turn Blind](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2018.02520/full), lower head exploration sometimes accompanied more first-time passes.
An easy option in front of the player and a lack of other perceived options could both give this pattern.
Thus a count of shoulder checks is not proof of better play.
Hold visible teammates fixed, change the availability of a third player in a plausible lane and ask whether a sight in time can change the actual request.
Count legitimate return passes separately from changes of direction.
Do not reward a scan.

[Visual Scanning and Technique Improve Performance in a Standardized Soccer Passing Task](https://www.mdpi.com/2076-3417/15/20/11045) compared receiving and releasing foot sequences under different directions for 45 U12 and U13 academy players.
It motivates a moving-body test in both directions and a separate history for each foot.
It is not a source of senior match rates, contact powers, or a required number of touches.
See receipts/tempo-notes.md for the definitions, matches, counters and limitations of the 60-game [StatsBomb open data](https://github.com/statsbomb/open-data/tree/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb) comparison.

## Support and the risk of spoiling an otherwise useful kick

The Hamburg Bit-Bots [kick engine report](https://bit-bots.de/wp-content/uploads/2021/10/Praktikumsbericht.pdf) discusses how a balancing goal could pull the kicking leg off its intended path.
In the [archived stabilizer](https://github.com/bit-bots/bitbots_motion/blob/master/bitbots_dynamic_kick/src/stabilizer.cpp#L39-L60) an optional path takes the opposite foot's pressure reading and adjusts the trunk request.
The [kick engine](https://github.com/bit-bots/bitbots_motion/blob/master/bitbots_dynamic_kick/src/kick_engine.cpp) plans distinct transfer, backswing, kick, return and lowering phases.
I read the code and report.
I have not run this ROS stack or established that its pressure path is enabled by default.
Its gains, sole limits and timing are not human movement data.

The concrete use is a counterfactual.
Keep the same swing and incoming ball.
Test whether the body's own recent support state permits starting the swing, then separately test a balance response acting through the trunk.
Require that the achieved kick, a genuine miss, landing, delayed fall and full loaded-foot travel are all still observable.
The three supported successes in our fresh 32-start MuJoCo panel had 6.76, 7.69 and 11.09 degrees of worst direction error.
A tightened 10-degree window would remove the only primary-lane success.
This is a sensitivity check, not a replacement for the registered 12 degrees.
See receipts/drive-check.json.

## The ball can arrive from another direction

The [two tracked games from Metrica Sports](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996) let us [challenge the chosen encounter](receipts/arrival-notes.md).
Measured from 0.6 to 0.2 s before the reception, a slow incoming ball directly against a runner moving 2 to 4 m/s appeared once in 1,295 qualifying tracked passes.
The same condition covered 160 of 160 contacts from the controlled running drill.
These tracks do not reveal a player's chosen foot, body facing or ball height.
A useful follow-up is a pass across the player, followed by one alongside them.

The [FIFA Training Centre directional control exercise](https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/directing-the-ball-with-the-first-touch.php) suggests a way to distinguish a receipt that leaves another play available.
Test whether one can still reach the next pass after the first contact, and repeat with the same arrival and a different opponent or open lane.
The [B-Human intercept generator](https://docs.b-human.de/coderelease2026/motion/motion-walkgenerators/) gives lateral stepping and turning a shared physical budget.
Test which movement the player needs when moving across a pass.
Use our existing motor and check if turning an extra step actually costs lateral range.
No robot step size or controller weight is a human threshold.

A browser [football tackle demo's architecture notes](https://github.com/rblaurent/football-tackle-lab/blob/cc0cb9b1bb26a3f362c33ccad7ebf196b8b3ab92/docs/ANIMATION-SYSTEM.md) describe measuring movement, start and end pose, and foot support before selecting a motion.
A useful control is to remove the ball once the strike is committed and check what the same follow-through does, including the other foot.
Its [README on provenance](https://github.com/rblaurent/football-tackle-lab/blob/cc0cb9b1bb26a3f362c33ccad7ebf196b8b3ab92/README.md) distinguishes project code from third-party assets.
Only the public design notes were consulted.
No other game's clips, characters or code were downloaded or used here.

## A foot can turn while it supports the player

In a [force plate study](https://pubmed.ncbi.nlm.nih.gov/40328441/) nine experienced male players kicked a stationary ball in three directions relative to the run-up.
The support foot rotated more on sharper angled kicks.
Those kicks do not tell us how much sliding is acceptable during an ordinary moving touch.
[Kovar, Schreiner and Gleicher](https://graphics.cs.wisc.edu/Papers/2002/KSG02/cleanup.pdf) distinguish heel and forefoot constraints and warn that errors in the chosen plant can introduce their own faults.
Their method permits some leg stretch, which we cannot assume when testing fixed anatomy.

These observations change the check.
Try to explain the visible 96 mm discrepancy as a roll or turn around a moving contact patch before calling it sliding.
Separate possible material contact from the existence of a force.
See [the stance check](receipts/sole-plan.md).

## Do the simulated receivers have less space?

[Forcher and colleagues](https://pubmed.ncbi.nlm.nih.gov/36495564/) measured pressure in the closing seconds of defensive phases at several scales, from the ball carrier to the whole team.
The [full methods](https://pure.rug.nl/ws/portalfiles/portal/1055451766/The_keys_of_pressing_to_gain_the_ball_Characteristics_of_defensive_pressure_in_elite_soccer_using_tracking_data.pdf) also review distance to a nearby defender as a much simpler proxy.
Our first check has a different question and clock.
Measure the receiver's space at the instant of the pass and who was closing in the preceding 400 ms.
An opponent in a dangerous lane, active closing speed and distance to the nearest opponent are different measurements.
Do not award a pressured reception from a distance flag or from pressure at the eventual meeting point.
See [predeclared release comparison](receipts/space-plan.md).

## When is a foot taking weight?

[OpenSim's Hamner running pipeline](https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Pipelines/Hamner) exposes vertical marker positions and measured forces under separate labels.
[The local comparison](receipts/force-notes.md) checks those signals against one another with the clocks, input digests and both wrong-leg and wrong-time controls.
[Support leg action in maximal instep kicks](https://eprints.chi.ac.uk/id/eprint/2133/1/Augustus_Mundy_Smith%3B_Support_Leg_%28JSS-2016%29%20final.pdf) connects the mechanics of the supporting leg to movement at the pelvis and striking leg.
That is a reason to look at the whole motion during a ground contact.
It gives no exact load for our player or for a running touch.
[GroundLink](https://csr.bu.edu/groundlink/) is another possible source of paired motion and force.
I did not download or measure GroundLink.
No change to the match follows from this exercise.

## Can a player recover from a misleading first glance?

[Lopez-Moliner and colleagues](https://personal.fgb.vu.nl/~jsmeets/2010/Catching-EBR10.pdf) hid different parts of a thrown ball's flight while people tried to catch it.
Difficulty depended on the timing of the loss and how much time remained after vision returned.
Transfer the experimental design to football by hiding one early or late observation for the same player on the same approaching pass.
Do not import a precise human response time from a hand task.
[Aksum and colleagues](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.562995/full) report an exploratory in-game study of five midfield players.
Their eye fixations and the simulation's visible positions are different observations.
[Our measurement](receipts/mixed-notes.md) shows that a player with all the positions can still be wrong about the speed immediately after a pass.
A separate decision check is needed to determine whether that miss actually loses the ball.

## Does the boot people see match the contact surface?

[MuJoCo 3.3.0 on collisions](https://mujoco.readthedocs.io/en/3.3.0/computation/index.html) explains the use of convex hulls for ordinary collision meshes and convex pieces for more detailed objects.
Loading a visual shoe as a single collision mesh would therefore be a change in geometry that requires measurement.
A heel and toe driven by different bones can also move relative to one another.
[Wang and colleagues' Tight Inclusion](https://github.com/Continuous-Collision-Detection/Tight-Inclusion) exposes continuous vertex-face queries with a minimum gap, a numerical error bound and the precision achieved before stopping.
This is a possible conservative screening method for missed contacts.
A possible contact in that screen would still require checking the distance to the actual moving material surface and the direction of relative motion.
These are references only.
I did not install either package for the geometry check.

## A microscopic displacement and a visible decision

[Goldberg's floating-point tutorial](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html) explains why subtracting nearby quantities can expose rounding from earlier arithmetic.
[Shewchuk's robust predicates](https://www.cs.cmu.edu/~quake/robust.html) separate a sign decision from blindly trusting the last digit of an approximate calculation.
This is a one-dimensional, constrained anchor calculation, so we need no triangulation library.
To test that calculation independently, [Python fractions](https://docs.python.org/3/library/fractions.html) preserve the exact value of each binary input, including values such as 0.7.
See [the exact input test](receipts/sensitivity-score.py) and [the branch condition](receipts/EDGE-CASE.md).
A more forgiving tolerance would need testing on a real overrun.
The experiment does not propose rounding the position of the ball or changing offside.

## After the first touch

[Link and Hoernig on individual possession](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0179953) give a reason to separate a physical action, proximity and control.
Their method uses more than a distance threshold.
The [synchronized Metrica data](https://github.com/metrica-sports/sample-data) let us test a narrower observation on both systems.
The [corresponding protocol](receipts/after-plan.md) keeps early passes, stationary traps and an opponent closer to a running receiver distinct.

## Receiving a ball to turn

The [University of Tsukuba's account of a 180 degree turn](https://www.tsukuba.ac.jp/en/research-news/20250703140000.html) links better trapping to preparing the body for the intended exit and rotating the ankle.
The study compared university players with and without national tournament experience.
I verified the university's summary and [paper identifier](https://doi.org/10.1177/17479541251350820).
I did not obtain their trajectories.
This drill does not establish what a professional player should do on an unopposed short pass.
It suggests measuring the distance to a playable position and the alignment required for the next action separately.
Changing the timing of a swing cannot fix every position, and withdrawing a boot can let the incoming ball travel a little farther before contact.
The exact match timestamp is an important control for a transplant from the old model.
It is too narrow to decide whether a two-foot player would ever get to the same pass.

## Can the player turn earlier?

[An observational study of 783 on-ball actions](https://pmc.ncbi.nlm.nih.gov/articles/PMC6295565/) links head movement before reception to particular choices including turning and forward play.
It does not establish that changing body yaw alone would help, or supply a deterministic instruction to turn.
[A directional passing test with 45 U12 and U13 academy players](https://www.mdpi.com/2076-3417/15/20/11045) makes the next target visible on a separate board before the return ball is controlled.
Its rules require a control before passing.
The experiment separates the opportunity to know a direction from being able to execute a first touch.
Its timing and technique distributions cannot be transferred to a pressured senior match.
Both support testing what information was available before moving a player's body.
They do not warrant supplying the eventual exit as an input to the earlier player.

## A thigh warning 35 metres from the ball

The [Tight Inclusion study and benchmark](https://continuous-collision-detection.github.io/tight_inclusion/) separate missed intersections from conservative false alarms in continuous collision detection.
For the 2201 replay that makes both shortcuts risky.
An overlap of limb bounds alone cannot establish a collision, and a snapshot with separated edges cannot certify the next 8.33 ms.
The [three-mesh-bvh project](https://github.com/gkjohnson/three-mesh-bvh) documents its static geometry assumption and an option to refit a tree after vertex changes.
A static mesh index at one pose cannot certify a changing skinned surface throughout the interval.
Reuse a spatial index to reject distant candidates if profitable, then report a crossing, a conservative separation, or an unresolved interval for each remaining candidate.
These references informed the test design and do not certify our implementation.

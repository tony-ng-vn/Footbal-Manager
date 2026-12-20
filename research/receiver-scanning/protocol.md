# Receiver scanning protocol

This is a research drill on the small-match motor and contact solver at d09dee4.
No change to gameplay is proposed.
All starts, including bad kicks, count once.
The opening is the pairing unit across players, conditions on the same seeds, and training runs.

## Before fitting

Development used seeds 47000000 through 47002599.
A body turn alone was inconclusive.
Stepping forward only with a sighting lost to stepping forward unconditionally.
A moving target and responsive kick made the passes less consistent.
Keep the stronger proactive receiver and an identical, pre-aimed pass for every arm.
The sprinting run-up sometimes produced an unpowered nudge before a strike.
Keep that run-up for a stress test.
Trials with varying marking distances and lane coverage replace a mark that always stood 2.5 m away.
A coarse peripheral sample used to overwrite a more reliable trajectory.
The regression test covers the resulting false swerve.

Use [gate.ts](gate.ts) on 5000 new starts from 47010000.
Before training, require a positive lower paired 95% limit for retention from one initial shoulder look versus ball tracking, and from using the pressure side versus reversing it with the same look.
A sustained look away must have a negative upper limit.
When the first-touch response is disabled, the estimated benefit of the initial look must shrink.
Show all arms, including fixed foot offsets and a longer approach.
Failure stops fitting pending a documented diagnosis.
Use these starts only to decide whether attention is worth studying.

## Endpoints

The main endpoint and sole practice return is a binary retained reception.
A reception needs a strike from the passer, a subsequent receiver touch and control within one second of that touch.
Control uses the small-match thresholds for sustained proximity and relative speed.
Count retention if the receiver has control again or still has it 600 ms after first control without another player's intervening touch.
The 4.5 s clock runs from the opening.
A defender control or pitch exit ends the trial.
Count a defender touch before the receiver as an interception, even if the ball later reaches the receiver.
Also separate clean receptions, actual defender control and quick control within 350 ms of the first touch.
Post-impact speed and separation 200 ms later are conditional on obtaining the measurement.
Report retention both per opening and conditional on reception.

Only gaze differs across the five main arms.
A 5 Hz command can request either shoulder or track the estimated ball.
The receiver can keep, reverse or replace the command until their own first touch.
After contact all arms use the same ball-tracking request.
Count a requested excursion reaching 60 degrees from the ball and its return within 30 degrees before either contestant touches it.
Report separately how many completed turns actually lost ball visibility.
Use true bearing only for measurement.
Do not use gaze, ball visibility, defender sightings, future state or a movement label as reward.

The [gate passed](results/gate.json) before fitting.
The early look saved 139 and lost 81 retained receptions.
With no steering it saved one and lost one.
An unconditional deeper approach did not beat the tracking comparison.
All 60000 runs took 18.87 wall seconds locally with one low-priority Node process.

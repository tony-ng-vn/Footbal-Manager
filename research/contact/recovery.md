# Can the boot return to rest without pushing the ball?

**Keep the slower return out of gameplay.** It reduced a burst of passive touches, delayed legitimate second kicks and made one previously reachable pass miss. Both versions use the experimental [moving stroke](runup.md). The game still uses its original motor.

## Why test the return?

In [finishing](finishing.md) setup 5, heading right, the defender reached the ball first. The attacker later requested a shot at 11.798 m/s. At 1.046498 s the leg was in flight with the boot drawn back. The effective boot hit through the body's movement. No swing speed entered the response. At 1.050 s the command switched to chase, then to hold. The disc moved from 0.110 to 0.308 m ahead of the runner by the end of step 135. A **return** from behind neutral is a forward movement.

The attacker made 11 passive contacts on 11 different steps in 78.5 ms. The defender made the two earlier contacts and one later contact. Let the raw offset from the root at each end of a step be length × unit vector. Its displacement equals the change in length times the mean unit vector plus the change in direction times the mean length. Projecting onto the actual normal and subtracting just the length term left **9 of 11** contacts separating. This calculation uses the original states. To see what actually changes, replay the commands.

Change only the target speed limit on return to 0.40 m reach, from the 3.30 m/s draw limit to the ankle recovery limit of 0.65 m/s. These are experimental scales. Neither limit establishes human leg speed. Keep acceleration, drawing back, active extension and the one physical impulse calculation unchanged. Require fewer recovery contacts without a lost second kick, a higher peak speed from unrequested contact or a delayed burst.

With identical commands and root movement the burst fell from 11 to 3 and the last exit speed from 6.527 to 4.329 m/s. **Seven more contacts came at 1.601–1.669 s.** Over the whole 4.8 s the contact count was 14 → 12. When the players could react again the count was 14 → 7. Neither version scored. Three and 22 runners agreed with the same commands. The ordinary unopposed setup 0 retained its entire ball path.

## Check a new approach

The [probe](recovery.mjs) varies initial running speed, facing, ball position and speed, when to cancel and when to try again. All commands are fixed before play. The 72 central and near approaches give **43 distinct pairs of ball trajectories**. The other 36 attempts start 45 cm off line. Each condition checks one runner against 22. The distant players move outside the exercise.

| Measurement | 3.30 m/s | 0.65 m/s |
|---|---:|---:|
| Starts with any contact out of 72 | 48 | 48 |
| Powered second attempts out of 72 | 21 | 22 |
| Contacts with zero requested swing | 171 | 81 |
| Largest ball exit speed at those contacts | 0.458 m/s | 0.998 m/s |
| All passive contacts | 195 | 125 |
| Most contacts in one attempt | 35 | 35 |
| Signed gap at all contacts, mm | −1.393 to +0.041 | −1.393 to +0.047 |
| Offset attempts missed and smallest sampled clearance | 36/36, 232.2 mm | 36/36, 232.9 mm |

Starts 75 and 81 gained a powered second strike at 0.888393 s. Different cancellations produced the same pair of ball paths. **Start 84 lost the strike.** A 3.15 m/s runner cancelled at 0.20 s and asked again at 0.35 s. The original return finished before the first passive touch at 0.309444 s. The slower boot was still extending at contact at 0.325004 s. Its travel speed was 0.810 instead of 0.310 m/s. The ball left at 0.953 instead of 0.405 m/s. The second swing now missed, with a minimum endpoint gap of 77.8 mm after the new drive began. The previous strike was at 0.596611 s. The solver checks for a collision throughout each step.

The [stationary releases](rearm.mjs) retained 84 powered second contacts from 120 sustained second requests. Of those 84, 68 came later. Median delay 150 ms, maximum 317 ms. On the [challenge panel](receipt.mjs), 14 of 24 paths changed with 22 runners despite the same two passes and one controlled receipt. The other 19 runners can change observations. Autonomous 11v11 evaluation remains separate from these drills.

## Reproduce the new panel

Use Node 24 and a checkout containing this note. Seed 2, one low-priority worker. The full comparison including follow-ups took under 60 CPU seconds. The command below runs only the new panel. No policy files or training required.

```bash
source cloud/env.sh
git fetch --no-tags origin integration/eleven
work=$(mktemp -d)
git archive 68c09dd7b4505f93d05defd580412b965b783525 src package.json | tar -x -C "$work"
mkdir -p "$work/research"
cp -R research/contact "$work/research/"
nice -n 16 node --single-threaded "$work/research/contact/recovery.mjs" > "$work/paired.jsonl"
jq -s 'map(select(.baseline.secondHit != null)) | length' "$work/paired.jsonl"
jq 'select(.j == 84)' "$work/paired.jsonl"
```

Each line contains both treatments. Times are seconds, distances metres, velocity m/s, impulse magnitude N·s. Stop and retry use 20 Hz command ticks. Physical step indices start at zero at 120 Hz. Negative gap means overlap. The physical ball radius is 110 mm. The experiment has no shoe mesh or anatomical foot side. The next useful comparison is whether a player can cushion a loaded foot while preserving free recovery between attempts.

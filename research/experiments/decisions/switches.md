# C3.2C. Why did the player switch?

## Protocol before replay

Reproduce all 43 C3.2B requests after one carry, including 12 natural choices.
Keep the original four-second deadline and six-second follow-up. Stop probing
at another player's first contact, the actor's next strike, or a stoppage.
Keep the original target separate from the aim point. Re-leading the same
teammate is not a switch.

Record which condition reopened the decision, the difference between the
held command and a newly offered pass, and the first full ranking won by
another action. Compare the player's privately predicted approach with the
actual body, boot and observed ball at that ranking. For switches still
inside the predicted approach compare the initial kick under the current
observations with the same calculation substituting the predicted body and
boot, the predicted ball, or both. Keep other players at the new observation.
This diagnostic never changes an input to the controller.

Compare the ordinary replay with retaining the target at every subsequent
full ranking where the player still offers it. Use the current aim and power
for that teammate. Stop the intervention permanently if the pass disappears
or another action has already taken over outside the ranking. Leave recovery,
perception, expiry, contact and every other player alone. Never invent an
unavailable pass or extend the clock. Check equality through the changed
decision and the saved C3.2B events in the ordinary replay.

Report clean target deliveries, team play before opposition and opponent
involvement separately. Show the 12 unused forward routes and the stalled
cases separately. A different outcome in these selected branches is not a
general estimate of the value of commitment.

## Reproduction

Use the frozen C2 and [C3.2B](timing.md) directories. Run from the repository
root with a fresh local output directory for the first command.

    npm run compute -- --lane batch -- node research/experiments/decisions/switches.mjs artifacts/decisions-c2 artifacts/decisions-timing artifacts/switches
    node research/experiments/decisions/retention.mjs artifacts/decisions-c2 artifacts/decisions-timing artifacts/switches > artifacts/retention.json
    node --test research/experiments/decisions/*.test.mjs

The ordinary replay matched the saved events, plans and subsequent rankings
for all 43 requests. At a changed ranking the retained branch substitutes the
same receiver's newly offered pass. It does not freeze the kick direction,
grant more power or guarantee a strike. A full ranking can be triggered by
the risk of the held kick even if a newly aimed pass scores differently.
A later switch back to the same target does not erase a first departure.

## Does commitment help?

There were 27 departures. Four came from 12 passes chosen by the unmodified
controller after carrying. The other 23 came from 31 experimental alternatives.
Several requests share the same start. In 26 departures a live plan and
an offered pass permitted the comparison.

| Outcome among 26 requests | Normal, 4 s | Retain, 4 s | Normal, 6 s | Retain, 6 s |
| --- | ---: | ---: | ---: | ---: |
| Clean delivery to original target | 0 | 8 | 0 | 12 |
| Teammate played before opposition | 13 | 10 | 17 | 16 |
| Opponent played before any teammate | 5 | 7 | 7 | 9 |
| Any opponent play by deadline | 5 | 8 | 9 | 16 |

Play here means control or strike. The last row includes losses after a
teammate has already played. The ordinary branch was selected because it
departed from the original target, which inherently favors retention on
the first metric. At six seconds retention gained a teammate play in four
cases and lost one in five. It added opponent involvement in eight and
avoided it in one. No decisive ties were flagged.

### Risk-triggered switches

The controller reopens the full ranking when the pass risk goes from below
0.5 to at least 0.5. That check triggered 22 switches, six just one 50 ms
tick after the request. The winner of the new ranking determines whether
the player switches. In the ten departures among the 12 unused forward
requests, all ten followed this check.

By six seconds, retaining those ten delivered two clean forward requests,
gained no teammate plays and lost three. All four departures among naturally
chosen passes also followed a risk check. Retaining those four got two clean
deliveries but reduced teammate plays from four to three. These are small
and selected groups.

### Expired plans

In 36 of 43 requests the initial commitment deadline preceded forecast
release, including eight of the 12 natural choices. The controller can
extend an active swing and can choose the same player again. The deadline
alone is not a count of abandoned passes.

Only four first departures directly followed expiry. These were experimental
requests in three starts. All four remained below the risk screen when
reconsidered. All reached the target cleanly by six seconds if retained,
but only one did so by four seconds. Each went backward relative to the
original carry start. Three came from the 12 stalled sequences.

In opening 45, home-11 requested home-6 at tick 952. The plan expired 0.65 s
later, although forecast preparation was 1.25 s. With retention the strike
came after 1.25 s. In ordinary play a pass aimed at home-8 still reached
home-6 following a deflection. Getting the intended delivery right did not
create an extra team reception here.

## How much did the player's own motion explain?

At each of the 22 risk departures we replayed the original kick forecast
from the later observation. This can differ from the held command because
the receiver may have moved and the controller may have changed the lead.
Three of 22 original aims were below the screen with current inputs.
Substituting the originally predicted player and boot positions, velocities
and gait changed no classifications. Substituting the predicted ball state
moved three more below the screen, including one that had run beyond the
forecast horizon. Substituting both produced the same six below the screen.

The player was within 1 cm of the original approach forecast in 15 of 22
cases. The largest miss was 36 cm. The result concerns screen crossings,
not exact risk values or the quality of every approach. The body and ball
can interact. An isolated substitution is a sensitivity check.

One other departure followed a closeDown override that cleared the live
commitment before the next ranking. That request is outside the retention
comparison. No first departure was traced to the 70 cm path deviation rule.

## What changed the risk assessment?

In a second replay we kept the original launch and ball flight fixed,
including its predicted release time. We advanced each set of private
sightings from its own timestamp to that same instant. All initial risks
were reproduced exactly. Both ordinary and retained outcomes matched the
first run.

Of the 22 risk departures, updating only the opponent observations moved
14 original routes across the 0.5 screen. Updating only the receiver moved
five across. Updating both moved 16 across. These sets overlap. Changes to
the planned kick, its timing or the forecast can still matter. The engine
may have updated the aim between the request and the switch.

For example, in opening 45, away-11 chose away-6 at tick 652. At 653,
updating opponents alone took the original route from 0.39 to 0.66.
Updating the receiver alone gave 0.30. With both updated it was 0.59.
Retaining away-6 did yield a clean pass, but the ordinary continuation also
found a teammate. The opposition played by six seconds in both branches.

These are model scores, not probabilities. This test cannot separate a real
change in the defender's run from a new sighting, stale memory or a change
in extrapolation. The next useful check is to compare the rival forecast
to the rival's actual approach before the two branches diverge. Keep the
expiry cases separate. They involve a different mechanism and none was a
natural first choice after the carry.

# C3.2B. Does a carry improve the next pass?

## Protocol before replay

Use the same 48 C2 starts. Keep every start in the accounting, including
aborted carries and repeat strikes with no intervening decision. Use the
C3.2A four-second window to find full rankings by the actor after their first
powered carry and before their next strike, a teammate or opponent play, or
a stoppage. Count controls by the actor as settling. A touch alone need not
establish control. Inspect the first known route below the existing 0.5 risk
screen for each distinct receiver in that interval. Include rankings where
the player already chose that pass as checks, and report unused passes
separately. Freeze this list for the six-second follow-up.

Compare three continuations from the original decision.

1. Request the same receiver immediately if offered, even with uncertain
   motion or high risk. Preserve the original C2 pass comparison separately.
2. Request carry, then that pass once at its qualifying ranking.
3. Request carry and leave all subsequent choices alone.

Replay from kickoff. Verify the original C2 traces, all frames before each
substitution, the private menu and the other players' commands at that tick.
Allow natural rethinking and physical execution. Never hold a command until
it succeeds. Keep the original four- and six-second deadlines for all arms.

Track whether the next strike after the pass request actually targets that
receiver, whether another player intervenes, who controls or strikes next
and whether the opponent plays by the deadline. A clean delivery requires a
matching pass and the target playing next with no other player's intervening
touch. Flag ties and unresolved cases. Compare natural team outcomes from
the start even when the pass is abandoned. Keep the 12 C3.2A no-gain cases
separate. Multiple receivers from one start are correlated. No training,
live changes, inference about match frequency or hindsight choice of a winner.

## Reproduce

Start with the C2 directory from the [paired run](README.md). Use a fresh
ignored output directory. Queue the first command on a shared machine.

    node research/experiments/decisions/timing.mjs artifacts/decisions-c2 artifacts/decisions-timing
    node research/experiments/decisions/deliveries.mjs artifacts/decisions-c2 artifacts/decisions-timing > artifacts/c32b.json
    node --test research/experiments/decisions/*.test.mjs

Both C2 traces matched in all 48 starts. Of those, 24 had a full ranking
after an actual carry strike and before the next strike or the end of the
window. In 18 starts, 43 distinct start-receiver pairs cleared the screen.
Three lacked an immediate offer. All three were naturally selected after
carrying. Substitution of the natural choice reproduced the entire event
sequence in all 12 such checks.

## Timing changed which pass worked

Each row uses the same receiver for both requests. A clean delivery requires
an uninterrupted strike to that receiver followed by their control or strike
with no intervening third party or second contact by the passer. A later aim
to the same player counts. The first two rows include naturally chosen passes.

| Requests and deadline | Immediate only clean | After carry only clean | Both clean | Neither clean |
| --- | ---: | ---: | ---: | ---: |
| 40 matched, 4 s | 7 | 3 | 3 | 27 |
| 40 matched, 6 s | 6 | 6 | 4 | 24 |
| 31 unused, 4 s | 5 | 2 | 0 | 24 |
| 31 unused, 6 s | 5 | 5 | 0 | 21 |

The extra two seconds resolved three pending unused deliveries after a carry.
All five clean unused deliveries after carrying reached teammates behind
the starting ball position. In opening 45, home-5 at tick 1468 could pass
immediately to the keeper. After the carry the keeper touched the ball and
it went out. In the same opening home-11 at 919 got the opposite result
with home-5. The immediate attempt was deflected. Carrying first allowed
home-5 to play the ball after the four-second deadline.

## Where the forward requests went

Of 31 unused routes across 15 starts, 12 in ten starts had a projected meeting
upfield of the ball at the later decision. Neither timing produced a clean
delivery for those 12. After the carry the next events were as follows.

| Outcome before or at the attempted delivery | Requests |
| --- | ---: |
| Passed to a different receiver | 6 |
| Opponent touched or struck first | 3 |
| Carried again | 2 |
| Passed toward the requested player, another teammate touched first | 1 |

For comparison, all six forward routes the controller chose at their first
qualifying ranking produced a strike to that target. Two were clean by four
seconds and four by six. These choices came from different circumstances.
Selecting routes after seeing the carry also favors the later observation.
The comparison cannot establish that every switch was correct.

In the 12 stalled sequences from C3.2A only four starts offered a qualifying
pass between strikes. Of seven receiver choices in these starts, two worked
immediately and one after carrying by six seconds. In the two forward cases,
home-6 got in the way of the pass to home-8 (opening 45, tick 952), and
home-11 carried again after the request to home-10 (opening 50, tick 1888).
In that second case home-10 eventually played. Counting that later play as
a completed pass would hide the intervening carries.

## Compared with leaving the player alone

In the 15 starts with unused routes, natural continuation after the carry
produced a teammate control or strike before opposition play in six starts
by four seconds and nine by six. Compared individually with that continuation,
the 31 delayed requests gained a teammate play in three cases and lost one
in eight by four seconds. By six seconds they gained five and lost seven.
These comparisons weight starts with several receivers several times.
A teammate playing can still be followed by a loss. Neither team involvement
nor a clean backward delivery is a complete football objective.

A low forecast risk describes a route at a particular instant. The next
question is what changed between the request and release. Check the physical
approach and information available at each switch before considering changes
to pass preference or commitment. These are selected pre-calibration replays.

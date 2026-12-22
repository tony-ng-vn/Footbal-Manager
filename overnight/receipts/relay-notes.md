# The safe first touch and the quick pass trade places

On the confirmed gain, Away 3 normally takes the pass at 13.208042 s and carries it.
Giving the same player the option to prepare earlier produces a deliberate strike at 13.232107 s.
The ball arrives at 6.87 m/s horizontally and leaves at 16.10 m/s, turning 124.03 degrees in the horizontal plane.
The next player is Away 5, 13.91 m away, at 14.312839 s.

On the confirmed loss, Home 6 normally touches at 5.349948 s.
He starts preparing for the next pass, pulls out and never touches the incoming ball.
Away 8 gets it at 5.781008 s.
The receiver's intention has changed who reaches a real ball.
No hit should appear on a foot that never touched it.

## Recount from paired inputs

The [raw study](../redirect/RESULTS.md) compares one optional decision at a time, each on an actual recorded 11v11 delivery.
This is a comparison of 218 separate opportunities.
It cannot give an independent rate for a whole game with the option available everywhere.

| Incoming passes | Feeds | New redirects | Retained with team action | Losses before | Losses after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reference, validation | 40 | 2 | 2 | 16 | 17 |
| Changed, validation | 37 | 0 | 0 | 7 | 8 |
| Reference, confirmation | 78 | 6 | 6 | 20 | 25 |
| Changed, confirmation | 63 | 1 | 0 | 19 | 21 |
| Total | 218 | 9 | 8 | 62 | 71 |

The [second tally](relay-check.py) first tried to assert that each named redirect led to retained possession and another team action.
It failed on the changed opponent in confirmation, game 1, feed index 30.
The next action in that scoring window was unresolved.
I retained this exception and checked for 8 actions and one unresolved redirect.
The own-team named first touch dropped from 131 to 121.
There were 11 new immediate losses and two avoided ones.
The common seven-second window also found a loss increase, 68 to 79.
The changed opponent changes the available incoming passes too.
The results cannot isolate its effect by subtracting rates across rows.

For each of the [four clips](../redirect/TRACES.md) I checked 22 distinct identities, the frame clock and contact times against step, substep and fraction, the feed, the root, boot, phase and ball on both branches through the fork, and the next observed contact.
The [recount and hashes](relay-check.json) preserve the checks.
The recheck uses the original labels for the full 218 and independently checks the action and contact data in the four recordings.
The game still uses the original effective boot.
No result establishes a visible anatomical contact or a real-foot speed.

Use the experimental option for comparison only.
The next question is whether a player can prepare without giving up a playable receipt if an outlet closes.

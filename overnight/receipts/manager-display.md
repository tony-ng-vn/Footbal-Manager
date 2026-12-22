# Inspect the decision

[Open One instruction](<../manager/One instruction.html>) and choose a player and an instruction.
The first frame is the decision.
Play goes forward.
Rewind, then Play, pauses at the decision so the two pitches can be compared.
The two pitches show separate runs from kickoff.
The [handoff](../manager/HANDOFF.md) explains the measurements and separates what an observer knows from what the player can see.

## What I checked

The saved page is 796677 bytes with SHA-256 8bfa612cb3eec8f984367145488be41fa68075456084bcce1f3ca55228c3565b.
I checked the [two patch routes](manager-archive-verified.json) and the supporting records.
T3's preview rejects viewport height units.
For a display test I substituted 272px for 34vh and 248px for 31vh in disposable copies only.
These represent an 800px high viewport.
I checked widths of 365, 728 and 1120 CSS pixels, all three scenarios and twelve contact jumps.
Selecting a time returns to the close view, including after using Sol's view.
The [keyboard and playback probe](manager-keys.js) ran on a 729px copy.
It checked keyboard seeking, native controls, decision pause and resuming until the last sample in each of the three cases.
It reached the third ending at 8.85000 seconds after 47 scheduled synthetic frames.
Test copies were removed after verifying their hashes.
The page does not run new football or simulate a manager change in mid-match.
No phone, real-time frame pacing or untouched-page browser performance claim follows from these checks.
The separate [panel checks](../manager/format-check.py) concern drawing geometry.

# Clarifications to early notes

At 11:06 UTC I rechecked the pressure column for round one.
The phrase "pressure-free gain" in the first feedback entry was too strong.
At 9892003, release event 67, the nearest rival was 2.797 m from the receiver just after receipt.
That rival's track was 0.30 s old.
When the command first changed the closest actual rival was at 2.057 m and the closest fresh sighting at 3.758 m.
This was a retained stationary result with the player moving 0.582 m in stock and 0.579 m with the changed target.

The early compact printout in case-notes.txt used the word "foot" for the nominated receiver's available swing at the end of a contact step.
That describes the same receiver even when the event actor is a different player.
The event's player, action and speed come from the engine.
The stored boot, body, bodySpeed and nearest fields always follow the receiver.
The velocity pair brackets a simulation step and can include more than one impact.
Use the named event and speed to identify a block.
The print helper now labels the receiver explicitly.

The unqualified heading "changes" in the timing arms counts changed first menu instructions.
Later requests can differ normally, including the next change of aim or gaze.

The round two protocol compresses two different sequences into one sentence.
After the hold, Away 2 asked for an aligned swing at tick 5024 without an unpowered straight step.
Away 6 at 59.629 s asked first for the straight approach at tick 1194.
The cost variant left both sequences identical.
The unusually old commitment end in the first hold of these two examples belongs to expired memory, not a new request.

The first sight check compared a JavaScript object with an explicit undefined waypoint to the saved JSON which omits that property.
I normalized only the comparison to saved JSON.
The next check exposed one observation with no rival in the rear cone.
It stays in the denominator of five with no hidden-position test for that observation.
All live comparisons of sensor input, decisions and frames use deep equality.

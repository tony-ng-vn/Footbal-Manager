# Reading the shot and pass map

Open the [map](<../Shot map.html>) and click **All five**.
In the first six games home took 7 shots to away's 77.
With just the five numerical starting instructions exchanged, home took 78 to away's 4.
Click **Reset** and change one of the two other factors.
The [eight arrangements](formation-notes.md) keep the same players on their teams.
Both sides can change their plans during play.

Choose **One setting** and compare directness with pressing intensity.
Each exchanges that setting between both squads.
**Retest** shows four fresh seeds under swapped positions and roles.
The [selection and retest](values-notes.md) explain the comparisons.
To change just one team's input, open [One instruction](<../manager/One instruction.html>).
To watch one of those decisions in 3D, open [See the decision](<../choice/See the decision.html>).

## What is counted

The map contains 100 full simulated games with the three corrections, across 14 seeds.
The historical group has 8 arrangements of 6 seeds.
The other two groups have 9 arrangements of 4 seeds and 4 arrangements of 4 different seeds.
Each end change rotates the positions so Home always attacks to the right.
The individual event clocks are preserved.
A shot is a strike tagged shoot.
Neither an unexecuted request nor a goal after a different action is plotted as a shot.
Seven goals had a different last strike or no matching shot by the scoring side.
The [keeper example](<../keeper/Second touch.html>) shows why this matters.
The two blank shot maps in Retest under Other four are real rows.
See [the two games](../quiet/HANDOFF.md) and switch to **Passes into the final third** for their entry locations.
A line connects two events and says nothing about the path between them or later control.
The [midfield comparison](territory-notes.md) uses a four-second window.
[Longer windows](entry-notes.md) change the count.

## Verification

The [file digest and input list](shot-map-seal.json) cover 1018 shots, 66458 midfield attempts and 2606 entries.
The [independent scorer](shot-audit.mjs) walked the saved event groups directly.
Four edited inputs failed the digest guard.
The [display check](shot-screen.json) covers seven widths, 200 single-game views and all 3624 markers at each width.
A first display probe queried a label before selecting its game.
The corrected probe checks the selection first.
Run the following from this folder to verify the current page without generating another match.

~~~sh
python3 -B shot-final.py
node --single-threaded shot-audit.mjs 3 --pitch --page
~~~

For context see the [league comparison](reality-notes.md), the [Football Data English files](https://football-data.co.uk/englandm.php), their [definitions](https://football-data.co.uk/notes.txt) and [Metrica Sports samples](https://github.com/metrica-sports/sample-data).
These samples have different tagging conventions and opposition.

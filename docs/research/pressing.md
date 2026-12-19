# Pressing after the first defender gets beaten

## What happened

In the [2014 Champions League final, StatsBomb Open Data](https://github.com/statsbomb/open-data/blob/master/data/events/18241.json), Filipe Luís pressured Bale at 60:52. Bale dribbled past him and passed to Isco. Tiago pressed as Isco received at 60:55. Isco immediately passed to Marcelo. Atlético applied pressure twice, yet Madrid kept the ball.

The events establish timing and location. They leave the defenders’ intentions, communication and off-ball cover uncertain.

## Proposed simulation test

Start with a winger escaping pressure and a nearby passing option. Run paired trials with the same players, tactics and seeds. Change only the position of a covering teammate. In one variant they protect the central lane. In the other they are too far away.

Record whether the next defender closes down, screens the central lane or retreats, plus time to pressure and opponent progression over five seconds. Inspect what the defender could see when choosing.

**Hypothesis** — With visible cover, the defender should press more often across trials. A quick pass should still be able to beat the press. Investigate identical choices across both variants or automatic turnovers. Leave the outcome open.

## Next comparison

Find comparable sequences for City 2022/23 and Liverpool 2019/20, matching pitch zone and score state before comparing reactions.

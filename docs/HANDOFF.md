# Independent agent briefs

Read [the roadmap](ROADMAP.md). Pick one ready brief and keep changes within its output file. Record sources, assumptions and any decision needed. Each brief can proceed independently. Return a link and a short account of what changed. Keep implementation proposals separate from agreed decisions.

## Ready for parallel work

**A · Coaching evidence** → `docs/research/coaches.md`

Compare the three team-seasons in the roadmap. For each find a specific match sequence, its context, a credible linked tactical source and one alternative explanation. Cover when the team holds shape as well as when it presses. Flag gaps. Use the [Atlético note](research/pressing.md) as a starting point. Finish with a test using the same squad under different coaches. Avoid inferring a coach's private instructions from event data.

**B · Replay and inspection contract** → `docs/replay.md`

Specify the smallest set of inputs, commands, snapshots and decision traces needed for M1. Show one illustrative possession with a tactical change, distinguish what a player perceived from the true state, and explain how to detect the first differing tick across headless, paused and accelerated playback. Cover how to keep debug information out of the manager UI. No engine or framework selection required.

**C · Matchday interaction** → `docs/matchday.md`

Sketch one desktop flow from kickoff through a change, evidence and a rematch. Include a preview, cancel, apply and an observable sign that the team is adapting. Account for both a hands-on manager and someone delegating routine choices. Provide a compact wireframe and check it against the [playtest](playtest.md).

## When a decision is settled

Update the roadmap, name the smallest deliverable it unlocks, list the proof of completion and give it an owner. Keep unrelated work moving. Game implementation awaits design alignment. For future builds use `source /workspace/Footbal-Manager/cloud/env.sh` and WebGL 2 for headless checks. The [cloud smoke test](../cloud/README.md) verifies tools only.

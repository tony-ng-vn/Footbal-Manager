# Independent agent briefs

Read [the roadmap](ROADMAP.md). Pick one ready brief and keep changes within its assigned files. Record sources, assumptions and any decision needed. Each brief can proceed independently. Return a link and a short account of what changed. Keep implementation proposals separate from agreed decisions.

## Current research and handoff

The [match viewer](match-lab.md) opens on a minute of autonomous 3v3.
Its players use a separate controller and movement model.
The [2v1 drill](../src/possession.ts) resolves decisions and contacts in the simulation.
The 11v11 viewer still plays scripted motion.
[Experiment 002](../research/intelligence/stopping/README.md) found a timing gain in that drill and a loss against unfamiliar reaction times.
In the [earlier sighting test](../research/intelligence/stopping/results/early-transfer/README.md), remembering the opening at 200 ms gave no clear gain against unfamiliar reactions.
With immediate starts available, an [earlier position](../research/intelligence/stopping/lead-in/README.md) gained 15 and lost eight net receptions in two unfamiliar groups of 20,000.
Neither result established a gain.
On a separate sample, [finer timing](../research/intelligence/stopping/finer-starts/README.md) also failed to establish a consistent gain.
In the [opponent history study](../research/intelligence/stopping/opponent-history/README.md), observing earlier plays improved timing against stable tendencies and hurt against independent reactions.
Test whether the passer can learn from ordinary attempts without a dedicated first pass.
Keep the saved comparisons separate from gameplay.
The [pilot workflow](../README.md#research-pilots) trains offline and leaves gameplay unchanged.
The [projected student](../research/experiments/protocol.md#final-projection-result) gained seven passes on 4,000 familiar starts and lost two on 3,000 unfamiliar starts.
Neither change established an advantage.
Use the [development replays](../research/experiments/README.md#compare-the-same-play-against-different-reactions) to check when another observation or a different start can still help.
Before changing pass mechanics, check the separate [movement](../research/intelligence/experiment-003/README.md) and [strength](../research/intelligence/power/README.md) experiments.

Before starting parallel work, share the branch, owner, files, seed ranges and CPU budget.
Check other worktrees and active runs before generating a dataset.
The timing workflow has scored 300000-301999 and 720000-726999.
Use its [saved weights](../research/experiments/README.md#reproduce-a-result) to replay those openings.
The earlier sighting study used 73000000-73009999 across three matched groups.
Use the [saved approach times](../research/intelligence/stopping/results/early-transfer/README.md#reproduce-the-comparison) to replay those choices without fitting.
The position and timing studies used 74040000-74059999 and 75040000-75059999.
The [opponent history replay](../research/intelligence/stopping/opponent-history/README.md#reproduce-the-comparison) covers 76100000-76291999.
At handoff, link the [experiment record](../research/experiments/README.md) and give the commit, exact command, verified result, remaining uncertainty and next decision.
Keep new evidence separate from agreed gameplay changes.

## Before adding any behavior

Follow the [project-wide reuse rule](../AGENTS.md). **Can the existing model already produce this behavior?** Trace what the player observed, what they intended and what their body could actually do. If a cause is missing, add a mechanism that works across situations. For example, if a shoulder bump changes the boot's path and the resulting contact sends the ball wide, an extra accuracy penalty would count the bump twice.

## What agents can build now

The 2v1 possession and four scripted layouts share playback, camera and frame format.
The drill and its [pass timing experiment](../research/intelligence/README.md) share decisions and contact physics.
[Ball Lab](../ball.html) and the drill share impact and ball motion.
The [headless body prototype](../research/README.md) supports standing and a single lateral recovery step after a shoulder push.
See the [free motion data pilot](../research/mocap/README.md) before training.
Walking, strikes and connection to the game remain [design work](biomechanics.md).

| Owner | Delivered | Verification |
| --- | --- | --- |
| Scenario agent | Seeded 11v11, 1v1, 2v2 and 5v5 samples | Fixture tests for repeatability, populations and bounds |
| Playback agent | Fixed ticks, interpolation, speed and pause | Same tick across frame rates and isolated snapshots |
| Ground agent | Pitch, goals and stands | WebGL 2 full view |
| Player agent | Articulated figures, ball and shadows | Both teams visible in close and wide views |
| Integration | Shell, inspector, cameras, offline setup and browser test | WebGL 2 captures and browser vs Node state comparison |

### Next independent implementation briefs

Each owner can start from the same commit. Use the existing types, samples and Node test runner. Keep the lab working and avoid coupling any module to the fixture paths, loop length or team names.

- **State validation** — Own `src/validate.ts` and `tests/validate.test.ts`. Check finite values, unique player IDs, nonnegative ball clearance, stable tick sequence and scenario counts for fixture playback. Prove failures with deliberately broken samples. Keep pitch exits legal for future throw-ins.
- **Replay comparison** — Own `src/compare.ts` and `tests/compare.test.ts`. Compare two ordered streams of integer-tick frames. Report the first mismatched tick, player ID or ball, field and values. Verify equality, swapped array order, a one-tick perturbation and truncated input. Leave future hidden state comparison open.
- **Performance baseline** — Own `tools/bench.ts` and `docs/bench.md`. Run each layout headlessly with fixed seeds and a warm-up. Report runtime, machine, ticks per second and repeatability. Label the numbers as playback cost only. No football performance claims.

The [observation format](../src/types.ts) is a boundary for drawing and testing. The 2v1 records observations, decisions and physical results separately. Never use cosmetic model sizes, gait, or the demo ball path to resolve play.

## Parallel design and research

Start from the [observer review](observer.md). A and B can proceed independently. C belongs to M2.

**A · Coaching evidence** → `docs/research/coaches.md`

Compare the three team-seasons in the roadmap. For each find a specific match sequence, its context, a credible linked tactical source and one alternative explanation. Cover when the team holds shape as well as when it presses. Flag gaps. Use the [Atlético note](research/pressing.md) as a starting point. Finish with a test using the same squad under different coaches. Avoid inferring a coach's private instructions from event data.

**B · Replay and inspection contract** → `docs/replay.md`

Specify the smallest set of inputs, commands, snapshots and decision traces needed for M1. Show one illustrative possession with an AI coach’s instruction, distinguish what a player perceived from the true state, and explain how to detect the first differing tick across headless, paused and accelerated playback. Cover how to keep debug information out of the manager UI. No engine or framework selection required.

**D · Movement and contact** → `docs/physics.md`

Describe a ground pass received at rest and while turning at speed. Hold ball speed and ability constant. Specify what to observe in the approach, touch and recovery, including a physically unreachable pass. Give a reproducible check that can expose instant turns, snapping or possession awarded before contact.

## Later, when designing head coach controls

**C · Matchday interaction** → `docs/matchday.md`

Sketch one desktop flow from kickoff through a change, evidence and a rematch. Include a preview, cancel, apply and an observable sign that the team is adapting. Account for both a hands-on manager and someone delegating routine choices. Provide a compact wireframe and check it against the [playtest](playtest.md).

## When a decision is settled

Update the roadmap, name the smallest deliverable it unlocks, list the proof of completion and give it an owner.
Keep unrelated work moving.
Perception and player decisions for full matches still need design agreement.
Use WebGL 2 for headless viewer checks.
The [cloud smoke test](../cloud/README.md) verifies tools only.

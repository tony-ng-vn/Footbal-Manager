# Team 9 Player Lab

Stopped at the resource halt at 05:39 UTC after about 25 minutes.
The last Chrome job closed cleanly and no Team 9 process remained.
Do not run more local jobs while the halt applies.

The isolated worktree is $EXPERIMENT_CHECKOUT.
HEAD is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The last coordination SHA was 38e33b92d94c68ce96c3c90715a6892daf056bcf with no active integration order.
All changes are uncommitted additions in player.html and research/phase1/integration/.
Copy those two paths to the baseline to reproduce the source.
The patch export stopped at a shell lookup error for git and was not retried under the stop instruction.
No shared simulation changes, commits or pushes.

Existing visual previews are in the worktree at artifacts/player-lab/round8-loss-first.jpg, round8-loss-rival.jpg and round8-loss-control.jpg.
The lab is a Vite development entry, outside the shared production build list.
It records 400 frames of one 11v11 match and reuses the skinned cast, stage, camera track, ball orientation and replay timeline.
Open /player.html?seed=83167 for Away 6 under pressure.
Open /player.html?seed=2201 and select Lost after touch for Away 9.
Play starts the run at 1x or 0.25x.
Step through Support, Pass, Request, Touch, Next action, Opponent touch and Control.
Away 9 touched at 8.5201 s, Home 10 struck at 10.6917 s and recorded control at 10.9000 s.
Use /player.html?seed=83167&player=away-8&tick=221 for a swing with no contact.
Save a baseline JSON under Compare before and after and load it on the same player, seed and ends after a change.
Comparison follows absolute ticks and omits bone transforms.

Baseline and rounds 1 through 8 are logged in feedback.json.
The dense recording matched 17600 requests, 399 action transitions and 91 events across two openings with zero horizontal timeline error at 68 contacts.
The comparison matched all 800 repeat rows, detected a missing touch after changing the passer profile and rejected 16 malformed or incompatible pairs.
This measures sensitivity only.
The latest scoped type check, six Node tests and Chrome software WebGL run on seed 2201 passed.
Round 8 found 22 skinned actors, one ball, correct speeds and reverse seeks, the actual loss and no browser errors at 1280 x 800 and 390 x 844.
The prior 83167 browser run verified the changed trace before the lost-reception controls were added.
See round3.json through round8.json for measurements.
The first two probe scripts target earlier prototypes.

Round 9 was planned only.
At control the two bodies can obscure the ball.
The rig interpolates 20 Hz poses and an event on a substep boundary can have two equivalent timestamps within adjacent steps.
No held-out or reversed-side validation, patch check, full build, project suite, hardware test or gameplay improvement is claimed.

Historical commands used the process wrapper and slot limiter with a free PORT and GAME_CHROMIUM set.

    node --test research/phase1/integration/lab.test.ts
    LAB_SEED=2201 LAB_PREVIEW=artifacts/player-lab/round8 node research/phase1/integration/browser.mjs
    node_modules/.bin/tsc --noEmit --target es2023 --module esnext --moduleResolution bundler --strict --erasableSyntaxOnly --allowImportingTsExtensions --skipLibCheck --types node,vite/client research/phase1/integration/*.ts src/body/meshopt.d.ts

On an authorized healthy machine, review the recovery sightline and compare recorded ball paths and request streams before and after playback.
Freeze before using the untouched Team 9 validation seeds 9859100 and 9859101 in both directions.

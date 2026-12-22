# Team 9 Player Lab recovery

Use [integration.patch]($PHASE1/integration/portable/integration.patch) for review against `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The patch adds 11 files and 63,936 bytes.
Its SHA-256 is `20e69997fc50662bfe4107b62d772082adeae7b41fe414fa8c177c5e1a981f85`.
The separate [original export]($PHASE1/integration/portable/round8/integration.patch) recovers the exact round 8 files.
Do not stack the two patches.
[Open the five stills]($PHASE1/integration/portable/player-lab-stills.html) locally for the run, touch, loss and control without a server.
They are earlier images with measured captions, not a new recording of the updated route.

The worktree is `$EXPERIMENT_CHECKOUT` on `t3/phase-1-player-lab-and-integration`.
The uncommitted additions are [player.html]($EXPERIMENT_CHECKOUT/player.html) and [research/phase1/integration]($EXPERIMENT_CHECKOUT/research/phase1/integration).
The latter contains browser.mjs, compare.ts, comparison.ts, lab.css, lab.test.ts, lab.ts, map.ts, passage.ts, recording.ts and screen.ts.
The changes affect inspection only.
There is no shared game, default build entry, package, branch or release change.
No process was left running.
The local remote-tracking coordination ref was `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
I found no separate integration order there.
This local-only assignment excluded fresh network reads.

## What to inspect

The lab reads 400 samples of the existing match, from tick 0 to 399.
At 20 Hz a request lasts 50 ms and covers six 120 Hz physical steps.
The fractional contact clock comes from the recorded event and its active decision.
A boundary can be described as the end of one step or the start of the next.
The rig interpolates 20 Hz poses.
The ball follows the shared timeline and timed contacts.
The spectator map never supplies player beliefs.
The control label comes from the [engine's sustained proximity check]($EXPERIMENT_CHECKOUT/src/small-match/engine.ts:258).
A strike does not settle the next owner.

- On `/player.html?seed=2201`, follow Away 6 from support at 3.0500 s to the 6.0508 s touch and the chase request on tick 122.
  The old clip stopped at 8.0500 s, 9.2 ms before the pass strike.
  The updated clip ends at 9.1000 s and includes Away 9 touching at 8.5201 s.
- Select Lost after touch for Away 9.
  At tick 170 the first touch is in step 2 at fraction 0.416.
  The ball travels from (-0.32, 2.11) m at that contact to (-4.42, -3.05) m at Home 10's strike at 10.6917 s.
  This is the boundary of steps 4 and 5 of tick 213.
  Away 9 requested chase with a 0.45 s old ball sighting and made no contact in this interval.
  Neither tick 170 nor 213 records settled control.
  Home 10 records control at 10.9000 s on tick 218.
  The bodies hide the ball in the old control picture.
  The new route shows replay ball coordinates and control evidence separately.
  The camera is unchanged.
- On `/player.html?seed=83167`, Away 6 controls at 7.6833 s and strikes at 7.7619 s.
  Home 10 strikes at 7.7699 s in the same decision.
  These are two selectable events.
  Home 8 at 12.8580 s has control recorded at 13.1667 s but no further deliberate strike or different player's touch within three seconds.
  There is no evidence of a completed pass in that interval.
- On `/player.html?seed=2202`, Home 10 touches at 14.1546 s, Away 8 touches 0.1453 s later and Home 10 records control at 15.2083 s.
  An opponent's touch alone would have incorrectly labelled this a loss.
- On `/player.html?seed=83167&player=away-8&tick=221`, the 2.7 m/s swing has zero recorded impulses.

The [independent selection]($PHASE1/receipts/sequence-selection.md) and [selector]($PHASE1/receipts/sequences.mjs) prompted the three-second review window and separate strike, subsequent contact and control jumps.
The window stops at an interruption or the recording end and retains the earlier extension through a verified loss.
The independent rule requires a gap of at most 2 m and at least 0.25 m of closing at the first sampled result.
The lab retains its original closing-within-3-m tag at the active decision.
Away 9 on 2201 measured 2.368 m at decision and 2.410 m at the following sample.
It is a failure in the independent middle group.
Use Away 6 for the stricter closing case.
The [timeline]($EXPERIMENT_CHECKOUT/src/match-view/timeline.ts) and [event model]($EXPERIMENT_CHECKOUT/src/small-match/model.ts:83) are the primary sources for event timing.

## Checks and limits

The original export passed six tests from an isolated source archive in a path containing spaces.
The late-strike test failed before the window change.
Both focused updated tests passed afterward.
The complete updated seven-test file has not been run together.
The limiter denied the scoped type check for load or memory pressure.
I did not retry it or run a build, browser, GPU job or full suite.
Separate low-cost static checks were admitted.

The final patch passed the strict forward check against a temporary index at the baseline and a reverse check against the current files.
It applied in an empty path containing spaces.
All 11 files compared byte for byte and regenerating the patch gave the same bytes.
The patch includes no captured data, machine-specific worktree paths, binaries, symlinks or generated output.
The offline HTML contains all five original JPEGs byte for byte and 19 resolved labels or controls.
Its layout and interaction have only been checked statically.

[Verification]($PHASE1/integration/portable/verification.json) matched the independent 15 s event hashes for all three openings and five selected follow-ups.
All 87 contacts matched horizontally on both forward and reverse seeks, for 174 checks.
The largest reconstructed time error was 3.55e-15 s.
Request, recorded ball and event digests were unchanged by seeking.
A synthetic 1 cm change only to the saved ball x at tick 122 flagged that row alone.
This establishes sensitivity, not a gameplay gain, a complete 120 Hz trajectory check or a rendered sightline.
The prior [round 8 record]($PHASE1/integration/round8.json) covers the old interface only.
The phone image still needs scrolling for the inspector.
No fresh acceptance seeds were used.
The protected Team 9 seeds remain untouched.

This cycle started at 05:42:25 UTC on 22 December 2026 and finished in about 11 minutes.
The admitted checks used about 5.7 CPU seconds as timed inside the shared limiter, excluding wrapper startup, file reading and editing.
The CPU budget was 25 seconds.
The [protocol]($PHASE1/integration/portable/protocol.md) and [feedback]($PHASE1/integration/portable/feedback.json) continue the eight earlier rounds.
The earlier handoff and evidence are unchanged.

## Reproduce

Use the existing Node 24 and project dependencies.
From the worktree root, these are separate commands for an admitted local check.
The first checks the saved patch without replacing it.
The second compares to the independent receipt.
The third runs the complete focused test file.
The last is the deferred scoped type check.

```bash
base="$PHASE1"
out="$base/integration/portable"
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1
lab_check() {
  "$HOME/.local/bin/agent-process" run --name phase1-integration-check --ttl 100 -- python3 "$base/slot.py" "$@"
}
lab_check bash "$out/export.sh" check
lab_check node "$out/verify.mjs"
lab_check node --test --test-concurrency=1 research/phase1/integration/lab.test.ts
lab_check node node_modules/typescript/bin/tsc --noEmit --target es2023 --module esnext --moduleResolution bundler --strict --erasableSyntaxOnly --allowImportingTsExtensions --skipLibCheck --types node,vite/client research/phase1/integration/*.ts src/body/meshopt.d.ts
```

Stop on denied admission.
On a separate clean baseline use `git apply --check --whitespace=error-all "$out/integration.patch"` before `git apply "$out/integration.patch"`.
Do not reapply the additions over the source checkout.
The route uses the existing Vite root and motion assets.
The default production build omits player.html.

## Next capture

On an authorized healthy machine, the operator can use the [browser check]($EXPERIMENT_CHECKOUT/research/phase1/integration/browser.mjs) as the capture driver.
It creates and closes its own local Vite server, so the viewer needs no dev server.
The existing driver requests software WebGL and must stay off this restricted Mac.
On a hardware-only host remove the two SwiftShader arguments in the capture copy and verify the actual backend before recording.
Use one free loopback port, the same port in the process wrapper and PORT, an installed GAME_CHROMIUM, LAB_SEED=2201 and a fresh LAB_PREVIEW prefix.
Use one 1280 x 800 view.
Take a short capture from support through the pass strike, then select the Away 9 loss and capture the two contacts and control at quarter speed.
Keep the clock, ball coordinates, role and request visible.
Seek backward to tick 213 and forward to 218.
Reject a changed ball path, a hidden control label or a missing 8.0592 s strike.
Check the 83167 block separately by stepping the two same-tick landmarks.
The existing driver saves JPEGs when LAB_PREVIEW is set.
In the capture copy, add `await shot('strike')` after the Strike jump.
For continuous footage use the host's approved capture tool and run the following inside that copy after the first Touch screenshot and again just after selecting Lost after touch.
Choose '1' for the first rate and '0.25' for the second.
This lets each passage finish before the automated assertions resume.

```js
await moment('Start')
await page.selectOption('#rate', '0.25')
await moment('Play')
await page.waitForSelector('[data-state=playing]')
await page.waitForSelector('[data-state=paused]', { timeout: 60000 })
await moment('Touch')
```

The current deliverable is the offline still sequence and a runnable source route.

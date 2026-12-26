# Time to the first local Watch replay

Generating the fixed labels during the build brought the first visible field draw forward in all 15 pairs. Epoch 1 also arrived earlier in every pair. The browser still fits the network and waits three seconds between epochs.

## Production visits

These are milliseconds from navigation, shown as median [minimum to maximum] across five pairs per condition. Each visit used a fresh browser context. I reversed the order of the two versions between pairs.

| Chrome condition | First draw before | First draw after | Epoch 1 draw before | Epoch 1 draw after |
| --- | ---: | ---: | ---: | ---: |
| Native, loopback | 106.7 [105.2 to 115.8] | 30.3 [25.8 to 38.2] | 3110.2 [3104.6 to 3114.4] | 3039.9 [3029.5 to 3040.3] |
| 4x CPU slowdown, slow link | 865.2 [864.8 to 868.6] | 604.9 [597.6 to 611.2] | 3874.9 [3873.7 to 3879.1] | 3608.1 [3603.3 to 3612.4] |
| 4x CPU slowdown, offline after load | 403.2 [385.3 to 550.0] | 125.2 [117.2 to 150.7] | 3414.4 [3395.7 to 3853.9] | 3132.2 [3117.2 to 3207.5] |

I compared `npm run build` outputs from 7ef33034 and fcc75ac9 on a shared Apple M4 Pro with Node 26.15.0 and headless Chrome 159.0.8154.113. The benchmarks used the exclusive compute lane. Other applications could still run. The slow link added 150 ms latency and limited downloads to 200,000 bytes/s. Each visit loaded `/watch.html` over gzip on loopback without a login. Disconnecting after the resources arrived checks local execution. A cold offline visit still needs the page and scripts.

I timed the first draw into the field canvas in the viewport. The following animation frame also arrived earlier in every pair. On the slow link it moved from 875.9 ms [875.2 to 879.4] to 612.5 ms [605.8 to 617.7]. Neither measure includes physical display latency.

All visits showed 77.5% at epoch 0 and 88.5% at epoch 1, with matching predictions and no page or request errors. The revised first interval was 3006 to 3057 ms. Both versions had an offline outlier with a frame gap above 120 ms. These runs do not establish a frame rate gain.

## Where the time went

In a separate CPU profile, 259 of 360 non-idle samples on the original page were in possession simulation, compared with 1 of 91 after packing. The page still simulates a replay. A separate instrumented visit counted 511 sampling callbacks before and 26 after. On the slow link, median renderer script time through the first trained replay fell from 1467 ms [1444 to 1490] to 69 ms [61 to 86]. Most training setup used to run during the replay, so the change in time to the first draw is smaller.

## Cost

Watch grew from 44,031 to 46,625 bytes before compression. The HTML and scripts went from 20,571 to 21,099 bytes over gzip, matching the browser's transfer counts. The extra 528 bytes take about 2.6 ms at the tested download rate. Only the Watch entry script and its HTML changed.

I ran five more alternating pairs of `npm run build` in separate copies with the same dependencies. Every build succeeded and matched the expected asset sizes. Each pair held its own exclusive slot. The full command includes TypeScript and Vite. The Vite time comes from the CLI.

| Build time in ms | Before | After | Median increase within pairs |
| --- | ---: | ---: | ---: |
| Full command | 1898 [1725 to 2236] | 2419 [2281 to 2500] | 383 [183 to 766] |
| Vite stage | 208 [186 to 228] | 723 [722 to 766] | 514 [494 to 580] |

The extra time recurs on each full production build. The match-only build skips Watch. The Vite stage consistently cost about half a second more. The full command varied more on the shared machine.

## Correctness

The [production fit test](../../tests/watch-labels.test.ts) compares the built generator with the runtime simulator. Run `npm run check -- tests/watch-labels.test.ts`. I also checked all 2,400 labels against the original simulator in Node, Chrome and the JavaScriptCore shell. Within each engine the two versions matched at all 61 checkpoints, 480 optimizer updates, 24,400 validation logits, 24,400 scores and the choices and final states of 244 replays across four seeds. Floating point results vary across engines.

In an isolated copy, I changed the validation range and then a pass option. Loading the production module again in the same process picked up both changes. Continuous builds used the runtime fallback.

A separate Chrome check shortened the waits to inspect every displayed epoch and trace row. The timing runs used normal timers. In three more offline visits at 4x CPU slowdown, I switched Chrome tabs. A rapid return resumed the opening replay. After 5.25 seconds away, step 8 had already arrived. A separate visit stayed paused for 3.42 seconds in the background. After resuming, the pinned review stayed on epoch 0 until I selected the latest epoch.

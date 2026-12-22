# A small test kit for the football experiments

Open Player Lab.html in a hardware WebGL 2 browser.
Open Player Lab - Original.html for the baseline.
Both run offline.
Try Challenge, then Next event twice.
The experiment changes where a run goes and who meets the ball.
The main match still uses its original single contact proxy.

## Prepare the checkout

Use the existing Football Manager Cloud environment or a local checkout that contains the reviewed [commit fa0d8af](https://github.com/tony-ng-vn/Footbal-Manager/commit/fa0d8af952a83b95c6d4e3617247448be6d6aa90).
The command starts at the repository root, with this kit extracted separately to /tmp/football-check.
Use Node 24 or newer, Python 3.9 or newer, tar and Git.
For the cloud environment, run source cloud/env.sh first in Bash.
The optional tests use the existing project dependencies.
There is no install, pull, push, checkout change, browser launch or cloud job submission.
Only run code from sources you trust.

~~~bash
python3 -B /tmp/football-check/check.py
python3 -B /tmp/football-check/check.py --player --tests
~~~

The first command runs the engine changes alone.
The second uses the same changes bundled with the experimental Player Lab source and adds the ordinary project type check and test suite.
Choose one of the complete patches on the original source.
They overlap.
This is an offline research page.
The standard production build does not include it.

## What success means

Look for exit code zero and "verified" on the last line.
The checker applies exactly one patch inside a temporary export.
It compares the events, final frame and coaching history against saved values for seeds 83167 and 2201 and repeats each 15-second candidate passage.
The normal tests do not include all research files.
Two historical research expectations changed when the match trajectory changed.
The corrected cue tests for the standalone viewer were checked separately when producing this archive.
There is no claim of cross-platform identity until the same check passes there.

To add six complete 90-minute fixtures on both the reviewed and revised source, pass --full.
This costs substantially more CPU.
The six seeds are 83167 and 2201 through 2205.
These expected digests come from the locked match records.
The source corrections concern slide and roll during ground travel, a private support-line comparison at equality, and residual speed at a predicted stop.
The resulting games differ.
A successful run verifies those exact trajectories on the listed observations.
It cannot validate realism, browser animation, intermediate frames, balance or actual two-foot contact.

The code at the pinned base and its existing asset terms remain in effect.
Keep NOTICE.txt with both offline players for motion credits and software notices.
Keep the check records with the exact source version used.

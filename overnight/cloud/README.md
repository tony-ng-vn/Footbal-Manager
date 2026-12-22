# Reproducing the Phase 1 changes on a different machine

This kit runs existing code on the machine where the command is executed.
It does not start an agent, push a branch, or upload anything.
Use a prepared Football Manager checkout with the [reviewed commit](https://github.com/tony-ng-vn/Footbal-Manager/commit/fa0d8af952a83b95c6d4e3617247448be6d6aa90) in its Git history.
The default branch may lack that commit.
Use Bash at the project root with Node 24 or newer, Python 3.9 or newer, Git and tar.
Keep the kit outside the checkout.
Use a new output path for each run.

```bash
source cloud/env.sh
python3 /tmp/phase1/verify.py > /tmp/phase1-reference.jsonl
```

To compare a reviewed source patch, append its path to the command before the redirect.
Multiple patches are applied in order inside one disposable archive.
If two patches do not compose cleanly the check stops.
Pass --tests to include the TypeScript check and Node test suite with the preinstalled root dependencies.
Pass --full to include six 90-minute historical fixtures on both builds, or once for a reference-only run.
The default only runs the two short passages on 83167 and 2201 and repeats the same build for each.
The last line must say "passed" and the process must exit with code zero.
Use only trusted patches since this executes their code.

For the two 15-second passages, the reference event, final frame and coaching hashes come from matching Node 24 and 26 runs on macOS.
Full-match references for seeds 83167 and 2201 through 2205 come from the six previously archived 90-minute audit runs.
Changed hashes on a candidate are reported separately.
An intended change may alter events without improving football.
These checks alone cannot establish better movement, identical intermediate frames, presentation quality or acceptance on unseen seeds.

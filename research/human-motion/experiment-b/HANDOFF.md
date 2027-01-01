# Local orchestration handoff

Experiment B only · branch research/experiment-b-mocap · base f56db29 · coordination 38e33b92d94c68ce96c3c90715a6892daf056bcf · no pending B orders. No production or shared asset changes.

Fetch without switching the local integration branch.

```bash
git fetch origin research/experiment-b-mocap
git worktree add --detach ../football-motion-b FETCH_HEAD
cd ../football-motion-b
git rev-parse HEAD
cat research/human-motion/experiment-b/README.md
```

The [README](README.md) covers the exact run, demo and byte comparison. [Tool notes](TOOLS.md) cover access and adapters. detections.json.gz contains all three attempts, the solo trial and both rendered controls including reference joint arrays. motion.json, drill.json and metrics.json are ready for analysis without source media. Do not import the archive into the runtime.

**Integration decision.** Use the clips for reviewing poses only. The viewer maps directions to the existing rig's neutral offsets in parent space, estimates the chest frame from shoulders and hips, and places the lowest boot on a display plane. This leaves bone lengths fixed, twist underdetermined and root travel unknown. Preserve nulls, weight by visibility and reject identity gaps. Avoid the gait-specific mirroring, cycle and travel assumptions in capture.ts and bake.ts. Never feed guessed contact to controller.ts or drive the ball from these files.

**Next comparison.** Keep this footage as development evidence. Use a fresh CMU sidestep and another unseen challenge. Freeze the camera pair, sample times and error criteria. Compare a registered world model with this CPU baseline, checking missed support events and identity switches before fitting foot constraints. Ask the owner for local movie paths and any approved model assets only for new inference. No credentials belong in the checkout.

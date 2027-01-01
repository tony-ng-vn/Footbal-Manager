"""Post-hoc diagnostic for the optional search. Uses only saved 50 Hz recordings."""
import json

import mujoco as mj
import numpy as np

from run import OUT, CUE, body, evaluate


def audit(source):
    model = body.make_model()
    data = mj.MjData(model)
    rows = json.loads((source/"metrics.json").read_text())["rows"]
    paired = {r["id"]: r for r in rows if not r["foot_search"]}
    records = []
    for row in rows:
        if not row["foot_search"]:
            continue
        key = row["id"]
        name = key.replace("/", "_")
        old = paired[key]
        before, after = [json.loads((source/f"{name}_{i}.json").read_text()) for i in (0, 1)]
        assert before[:45] == after[:45]
        if not row["search"]["action"]:
            assert before == after
            continue
        # Count only complete lift-to-landing excursions in the response interval.
        trail = "left" if row["lead"] == "right" else "right"
        sole = model.geom(trail+"_sole")
        trace = []
        for f in after:
            if CUE+.5 <= f["t"] <= CUE+1.6:
                data.qpos[:] = f["simulated"]["qpos"]
                mj.mj_forward(model, data)
                trace.append(np.r_[data.geom_xpos[sole.id], data.geom_xmat[sole.id, 6:]])
        distance = evaluate.longest_step(np.asarray(trace), sole.size, .020)
        records.append(dict(id=key, group=row["group"], baseline=old["state"],
                            achieved=row["state"], at_8s=row["state_8s"],
                            trail_flight_m=float(distance), max_slip_m=max(row["post_slip_m"]),
                            unsupported_s=row["post_air_s"]))
    return records


if __name__ == "__main__":
    source = OUT/"search"
    records = audit(source)
    (source/"contact_audit.json").write_text(json.dumps(records, indent=2)+"\n")
    print(len(records), "actions,", sum(r["trail_flight_m"] > 0 for r in records),
          "with sampled trailing foot flights")

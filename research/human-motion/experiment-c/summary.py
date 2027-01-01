"""Inspect paired outcomes without averaging duplicates into the held set."""
import json
from statistics import mean

from reference import OUT

data = json.loads((OUT/"metrics.json").read_text())
rows = data["rows"]
print({k:v for k,v in data.items() if k != "rows"})
for row in rows:
    if row["lead"] == "right" and row["mode"] != "hand":
        print(row["id"], row["state"], row["completed"],
              *[round(row[k], 3) for k in ("ankle_rmse_m", "end_error_m", "peak_deg")])
for mode in ("hand", "blend"):
    group = [r for r in rows if r["push_Ns"] and r["mode"] == mode]
    print(mode, len(group), sum(r["completed"] for r in group),
          sum(r["state"] == "fell" for r in group))
    for k in ("ankle_rmse_m", "lateral_rmse_m", "peak_deg", "joint_rmse_rad", "rms_Nm",
              "no_support_s", "policy_us", "settled_after_event_s"):
        print(k, mean(r[k] for r in group if r[k] is not None))
    print("max foot slip", mean(max(r["slip_m"]) for r in group))

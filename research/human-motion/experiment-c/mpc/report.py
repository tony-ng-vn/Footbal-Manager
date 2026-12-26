"""Standard-library report for local orchestration, including per-case outcomes."""
import json
import sys
from pathlib import Path
from statistics import mean, median, quantiles

path = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name("metrics.json")
data = json.loads(path.read_text())
rows = data["rows"]
print(len(rows), "trials plus", len(data["replay_equal"]), "exact repeats")
print("seconds", round(data["elapsed_s"], 2), "peak MiB", round(data["peak_rss_KiB"]/1024))
print("mode clean/4 complete/32 falls gain loss 3Dcm lateralcm peak° Nm slipcm air_ms recovery_s plan_ms_p50 p95")
hand = {r["id"].rsplit("/", 1)[0]: r for r in rows if r["mode"]=="hand" and r["push_Ns"]}
for mode in ("hand", "blend", "mpc10", "mpc25", "mpc50"):
    group = [r for r in rows if r["mode"] == mode]
    pushed = [r for r in group if r["push_Ns"]]
    assert len(pushed) == len(hand) == 32
    clean = [r for r in group if "/0/" in r["id"]]
    assert len(clean) == 4
    changes = [r["completed"]-hand[r["id"].rsplit("/",1)[0]]["completed"] for r in pushed]
    times = [t for r in pushed for t in r.get("plan_ms", [])]
    def avg(key, scale=1):
        return round(scale*mean(r[key] for r in pushed if r[key] is not None), 3)
    print(mode, sum(r["completed"] for r in clean), sum(r["completed"] for r in pushed),
          sum(r["state"]=="fell" for r in pushed), changes.count(1), changes.count(-1),
          avg("ankle_rmse_m",100), avg("lateral_rmse_m",100), avg("peak_deg"), avg("rms_Nm"),
          round(100*mean(max(r["slip_m"]) for r in pushed),2), avg("no_support_s",1000),
          avg("settled_after_event_s"), *([round(median(times),2),
          round(quantiles(times,n=100)[94],2)] if times else []))

"""Run one bounded, resumable pass timing study from a JSON configuration."""
import argparse
import hashlib
import json
import os
import resource
import subprocess
import sys
from importlib.metadata import version
from pathlib import Path
from time import perf_counter

from protocol import PILOT, check, digest, encode, exclusive, identifier, integer, save, seal

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RUNS = ROOT / "artifacts/experiments"
STOPPING = HERE.parent / "intelligence/stopping"


def signature():
    # The batch runner fingerprints the physics and Node runtime separately.
    sources = [HERE / name for name in ("protocol.py", "sweep.py", "timing.ts", "evaluate.ts")]
    sources += [STOPPING / name for name in ("train.py", "policies.ts", "comparison.ts", "paired.ts")]
    sources += [ROOT / "src/pass-forecast.ts"]
    return digest({str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources})


def record(path, value):
    if path.exists():
        if json.loads(path.read_bytes()) != value:
            raise ValueError(f"{path.name} has changed. Preserve this run and choose a new id.")
    else:
        save(path, value)


def interpretation(groups):
    scores = [groups[key]["scores"]["selected"] for key in ("primary", "unfamiliar")]
    if all(s["ci95"] and s["ci95"][0] > 0 for s in scores):
        return ("The selected policy gained receptions in both groups.",
                "Repeat with independent training seeds and compare against the frozen forecast.")
    if any(s["lost"] > s["won"] for s in scores):
        return ("The selected policy lost more receptions than it rescued in at least one group.",
                "Inspect the lost passes on development starts before changing the timing rule.")
    if all(s["won"] + s["lost"] == 0 for s in scores):
        return ("The selected policy did not change any reception outcomes.",
                "Check how often it waits and how often a later start could help on the training set.")
    return ("The pilot did not establish a gain in both groups.",
            "Compare rescued and lost starts on development data before testing another policy.")


def run(args):
    start = perf_counter()
    plan = json.loads(args.config.read_bytes())
    check(plan)
    budget = args.max_seconds if args.max_seconds is not None else plan["maxSeconds"]
    integer("max-seconds", budget, 1, 3600)
    folder = RUNS / plan["id"]
    if args.repeat is not None:
        folder = folder / "repeats" / identifier(args.repeat)

    def call(program, script, **payload):
        # Node uses worker threads, the PyTorch sweep uses one process and one CPU thread.
        remaining = start + budget - perf_counter()
        if remaining <= 0:
            raise TimeoutError
        result = subprocess.run([program, HERE / script, folder], cwd=ROOT, check=True,
                                env=dict(os.environ, OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1",
                                         MKL_NUM_THREADS="1", VECLIB_MAXIMUM_THREADS="1"),
                                input=encode(payload), stdout=subprocess.PIPE, timeout=remaining)
        return json.loads(result.stdout)

    def timing(phase, **payload):
        return call("node", "timing.ts", phase=phase, **payload)

    with exclusive(folder / ".lock"):
        manifest = folder / "run.json"
        if args.resume and not manifest.exists():
            raise ValueError("There is no saved run to resume here")
        if not args.resume and manifest.exists():
            raise ValueError(f"{folder} exists. Use --resume or --repeat NAME for a new measurement.")
        record(manifest, dict(plan=plan, source=signature(), python=sys.version.split()[0],
                              torch=version("torch"), numpy=version("numpy")))
        summary = folder / "summary.json"
        if summary.exists():
            result = json.loads(summary.read_bytes())
            if result["fingerprint"] != digest(json.loads((folder / "frozen.json").read_bytes())):
                raise ValueError("Saved model does not match the completed run")
            print("Completed run. Rebuilding the report without retraining or reopening final seeds.")
            return summary

        print("Preparing practice and selection openings...", flush=True)
        data = timing("collect", train=plan["train"], selection=plan["selection"], workers=plan["workers"])
        print(f"{data['simulated']} new physical trials, {data['reusedRows']} reused rows.", flush=True)
        record(folder / "dataset.json", {k: data[k] for k in ("sha256", "simulator", "node", "baseline")})
        sweep = call(sys.executable, "sweep.py", plan=plan, resume=args.resume, live=args.live)
        selected = sweep["selected"]
        winner = next(c for c in sweep["candidates"] if c["name"] == selected)
        frozen = timing("freeze", selected=selected, received=winner["received"],
                        sha256=data["sha256"], simulator=data["simulator"])
        record(folder / "frozen.json", frozen)
        fingerprint = digest(frozen)
        print(f"Frozen {selected} at epoch {winner['epoch']}.", flush=True)

        def evaluate(group, first):
            path = folder / (group + ".json")
            if not path.exists():
                score = timing("evaluate", first=first, n=plan[group], unfamiliar=group == "unfamiliar",
                               frozen=frozen, simulator=data["simulator"])
                save(path, dict(score=score, policy=fingerprint, checksum=digest(score)))
            saved = json.loads(path.read_bytes())
            score = saved["score"]
            if (saved["policy"] != fingerprint or saved["checksum"] != digest(score)
                    or score["first"] != first or score["n"] != plan[group]):
                raise ValueError(f"Incompatible {group} checkpoint")
            s = score["scores"]["selected"]
            print(f"{group}: {s['received']}/{score['n']}, rescued {s['won']}, lost {s['lost']}.", flush=True)
            return score

        groups = dict(validation=evaluate("validation", 270000))
        if args.validate_only:
            print("Stopped at validation. Use --resume to evaluate the frozen policy.")
            return None

        published = [json.loads(f.read_bytes())["claim"] for f in (HERE / "results").glob("*.json")]
        claim = seal(RUNS / "holdouts.json", plan, fingerprint, published)
        save(folder / "claim.json", claim)
        groups["primary"] = evaluate("primary", plan["first"])
        groups["unfamiliar"] = evaluate("unfamiliar", plan["first"] + plan["primary"])
        decision, next_test = interpretation(groups)
        usage = resource.getrusage(resource.RUSAGE_CHILDREN)
        resources = dict(seconds=perf_counter() - start, cpuSeconds=usage.ru_utime + usage.ru_stime,
                         peakMiB=usage.ru_maxrss / (2**20 if sys.platform == "darwin" else 1024))
        result = dict(id=plan["id"], hypothesis=plan["hypothesis"], train=plan["train"],
                      selection=plan["selection"], fixedSlot=frozen["fixedSlot"], **sweep,
                      groups=groups, data=data, resources=resources, claim=claim,
                      fingerprint=fingerprint, decision=decision, next=next_test)
        save(summary, result)
        print(decision)
        return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=PILOT, help="JSON plan (default: pilot.json)")
    parser.add_argument("--resume", action="store_true", help="Continue an interrupted or validation-only run")
    parser.add_argument("--validate-only", action="store_true", help="Freeze and validate without final evaluation")
    parser.add_argument("--live", action="store_true", help="Print checkpoint metrics as training proceeds")
    parser.add_argument("--repeat", metavar="NAME", help="Run a fresh fit in a named folder using the shared cache")
    parser.add_argument("--max-seconds", type=int, help="Wall time budget for this attempt, up to 3600 seconds")
    parser.add_argument("--no-report", action="store_true", help="Finish with JSON only")
    try:
        args = parser.parse_args()
        summary = run(args)
        if summary:
            print(summary)
            if not args.no_report:
                from report import render
                target = summary.with_name("report.html")
                target.write_text(render(json.loads(summary.read_bytes())), encoding="utf-8")
                print(target)
    except (TimeoutError, subprocess.TimeoutExpired):
        parser.exit(124, "Time budget reached. Continue with --resume and a larger --max-seconds value.\n")
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()

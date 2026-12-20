"""Run one bounded, resumable pass timing study from a JSON configuration."""
import argparse
import hashlib
import json
import os
import platform
import resource
import subprocess
import sys
from contextlib import contextmanager
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path
from time import perf_counter

from protocol import PILOT, VALIDATION_FIRST, check, digest, encode, exclusive, identifier, integer, reservation, save, seal

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RUNS = ROOT / "artifacts/experiments"
RESULTS = HERE / "results"
STOPPING = HERE.parent / "intelligence/stopping"


def signature():
    # The batch runner fingerprints the physics and Node runtime separately.
    sources = [HERE / name for name in ("run.py", "protocol.py", "sweep.py", "timing.ts", "evaluate.ts")]
    sources += [STOPPING / name for name in ("train.py", "policies.ts", "comparison.ts", "paired.ts")]
    sources += [ROOT / "src/pass-forecast.ts", STOPPING / "results/policy.json"]
    return digest({str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources})


def scoring_method(source, physics):
    # Exact reviewed pairs only. A coordinator fix can preserve the evaluation
    # while a changed source hash still blocks incompatible training resumes.
    method = digest([source, physics])
    equivalent = json.loads((HERE / "results/methods.json").read_bytes())
    return equivalent.get(method, method)


def record(path, value):
    if path.exists():
        if json.loads(path.read_bytes()) != value:
            raise ValueError(f"{path.name} has changed. Preserve this run and choose a new id.")
    else:
        save(path, value)


def review_ready(folder, preview, requested):
    """A bare resume may advance only after exporting the requested review in full."""
    scores = folder / "validation.json"
    if preview is None or not scores.is_file():
        return False
    record(scores, preview)
    if requested == "json":
        return True
    from report import render
    page = folder / "validation.html"
    return page.is_file() and page.read_bytes() == render(preview).encode("utf-8")


def interpretation(groups):
    scores = [groups[key]["scores"]["selected"] for key in ("primary", "unfamiliar")]
    if all(s["ci95"] and s["ci95"][0] > 0 and (s["p"] is None or s["p"] < .05) for s in scores):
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


def ledger():
    # Local worktrees share one atomic reservation. Exported result records
    # carry the same protection to other clones after review and publication.
    if not (ROOT / ".git").exists():
        return RUNS / "holdouts.json"  # source archive without Git metadata
    git = subprocess.run(["git", "rev-parse", "--git-common-dir"], cwd=ROOT, check=True,
                         capture_output=True, text=True)
    return (ROOT / git.stdout.strip()).resolve() / "football-research/holdouts.json"


@contextmanager
def measure(path, start):
    totals = json.loads(path.read_bytes()) if path.exists() else dict(
        attempts=0, interrupted=0, seconds=0, cpuSeconds=0, peakMiB=0)
    totals["attempts"] += 1
    before = resource.getrusage(resource.RUSAGE_CHILDREN)
    try:
        yield totals
    except BaseException:
        totals["interrupted"] += 1
        raise
    finally:
        usage = resource.getrusage(resource.RUSAGE_CHILDREN)
        totals["seconds"] += perf_counter() - start
        totals["cpuSeconds"] += usage.ru_utime + usage.ru_stime - before.ru_utime - before.ru_stime
        peak = usage.ru_maxrss / (2**20 if sys.platform == "darwin" else 1024)
        totals["peakMiB"] = max(totals["peakMiB"], peak)
        save(path, totals)


def worker(program, script, path, *, deadline, **payload):
    # Node uses worker threads. The PyTorch sweep uses one process and one CPU thread.
    remaining = deadline - perf_counter()
    if remaining <= 0:
        raise TimeoutError
    result = subprocess.run([program, HERE / script, path], cwd=ROOT, check=True,
                            env=dict(os.environ, OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1",
                                     MKL_NUM_THREADS="1", VECLIB_MAXIMUM_THREADS="1"),
                            input=encode(payload), stdout=subprocess.PIPE, timeout=remaining)
    return json.loads(result.stdout)


def splits(plan):
    return dict(validation=plan.get("validationFirst", VALIDATION_FIRST), primary=plan["first"],
                unfamiliar=plan["first"] + plan["primary"])


def replay(plan, deadline):
    """Score the saved policy on its original starts without requiring the training runtime."""
    folder = RESULTS / plan["id"]
    path = folder / "summary.json"
    if not path.is_file():
        raise ValueError("No published final result for this plan")
    saved = json.loads(path.read_bytes())
    frozen = json.loads((folder / "frozen.json").read_bytes())
    physics = saved["data"]["physics"]
    method = scoring_method(signature(), physics)
    if reservation(plan, digest(frozen), method) != saved["claim"]:
        raise ValueError("The plan, frozen model or scoring method differs from the published study")
    for group, first in splits(plan).items():
        score = worker("node", "timing.ts", folder, phase="evaluate", deadline=deadline,
                       first=first, n=plan[group], unfamiliar=group == "unfamiliar", frozen=frozen, physics=physics)
        if score != saved["groups"][group]:
            raise ValueError(f"Replay disagrees with the published {group} results")
        print(f"{group}: reproduced the published scores and examples on {plan[group]} starts.", flush=True)
    return path


def run(args):
    start = perf_counter()
    plan = json.loads(args.config.read_bytes())
    check(plan)
    budget = args.max_seconds if args.max_seconds is not None else plan["maxSeconds"]
    integer("max-seconds", budget, 1, 3600)
    if args.replay:
        if args.resume or args.repeat is not None or args.live or args.validate_only:
            raise ValueError("Use --replay separately from training and resume options")
        return replay(plan, start + budget)
    preview = args.validate_only or plan.get("validationOnly", False)
    folder = RUNS / plan["id"]
    if args.repeat is not None:
        folder = folder / "repeats" / identifier(args.repeat)

    def timing(phase, **payload):
        return worker("node", "timing.ts", folder, phase=phase, deadline=start + budget, **payload)

    with exclusive(folder / ".lock"):
        manifest = folder / "run.json"
        if args.resume and not manifest.exists():
            raise ValueError("There is no saved run to resume here")
        if not args.resume and manifest.exists():
            raise ValueError(f"{folder} exists. Use --resume or --repeat NAME for a new measurement.")
        source = signature()
        environment = dict(source=source, python=sys.version.split()[0], system=sys.platform,
                           machine=platform.machine(), torch=version("torch"), numpy=version("numpy"))
        # The very first progress write can fail after the run is resumable.
        # Keep the original review request with the plan even on a bare resume.
        requested = "json" if args.no_report else "html"
        initial_review = requested if preview else None
        if args.resume:
            initial_review = json.loads(manifest.read_bytes()).get("initialReview")
        record(manifest, dict(plan=plan, initialReview=initial_review, **environment))

        path = folder / "progress.json"
        done = {}
        if path.exists():
            state = json.loads(path.read_bytes())
            done = state["stages"]
            if digest(done) != state["checksum"]:
                raise ValueError("Damaged progress checkpoint")

        def persist(name, value):
            done[name] = value
            save(path, dict(stages=done, checksum=digest(done)))

        def stage(name, compute):
            if name not in done:
                persist(name, compute())
            return done[name]

        claimed = (folder / "claim.json").exists()
        if preview and claimed:
            raise ValueError("Final evaluation already started. Use --resume without --validate-only.")
        if preview and done.get("review") != requested:
            persist("review", requested)
        required = done.get("review", initial_review)
        if required and not preview and not claimed:
            preview = not review_ready(folder, done.get("preview"), required)
            if preview and args.no_report and required == "html":
                print("Use --resume without --no-report to rebuild the validation page before proceeding.")
        export = "validation" if preview else "summary"
        checkpoint = "preview" if preview else "summary"
        summary = folder / f"{export}.json"
        if checkpoint in done:
            # A crash between checkpointing and publishing can leave one or
            # both exports missing. Never run the trial a second time to fix it.
            record(summary, done[checkpoint])
            record(folder / "frozen.json", done["frozen"])
            print("Saved results found. Rebuilding the report without training or evaluation.")
            return summary

        with measure(folder / "resources.json", start) as resources:
            def collect(**expected):
                return timing("collect", train=plan["train"], selection=plan["selection"],
                              demonstrate=any(c["mode"] == "imitate" for c in plan["candidates"]),
                              distances=any("cue" in c for c in plan["candidates"]),
                              workers=plan["workers"], **expected)

            data = stage("data", collect)
            dataset = folder / "data.json"
            if not dataset.is_file() or hashlib.sha256(dataset.read_bytes()).hexdigest() != data["sha256"]:
                collect(simulator=data["simulator"], sha256=data["sha256"])
            print(f"Dataset: {data['simulated']} new physical trials, {data['reusedRows']} reused rows.", flush=True)
            sweep = stage("sweep", lambda: worker(sys.executable, "sweep.py", folder, deadline=start + budget,
                                                  plan=plan, resume=args.resume, live=args.live))
            selected = sweep["selected"]

            def checkpoint_for(name):
                candidate = next(c for c in sweep["candidates"] if c["name"] == name)
                return {k: candidate[k] for k in ("name", "epoch", "received", "weightsSHA256")}

            winner = checkpoint_for(selected)
            control = checkpoint_for(plan["control"]) if "control" in plan else None
            frozen = stage("frozen", lambda: timing("freeze", selected=winner, control=control,
                                                     sha256=data["sha256"], simulator=data["simulator"],
                                                     baseline=data["baseline"]))
            record(folder / "frozen.json", frozen)
            fingerprint = digest(frozen)
            print(f"Frozen {selected} at epoch {winner['epoch']}.", flush=True)

            def evaluate(group):
                score = stage(group, lambda: timing("evaluate", first=splits(plan)[group], n=plan[group],
                                                    unfamiliar=group == "unfamiliar", frozen=frozen,
                                                    simulator=data["simulator"]))
                s = score["scores"]["selected"]
                print(f"{group}: {s['received']}/{score['n']}, rescued {s['won']}, lost {s['lost']}.", flush=True)
                return score

            groups = dict(validation=evaluate("validation"))
            if not preview:
                if signature() != source:
                    raise ValueError("Research code changed during the run")
                timing("check", simulator=data["simulator"], baseline=frozen["baseline"])
                published = [json.loads(f.read_bytes())["claim"] for f in RESULTS.glob("*/summary.json")]
                method = scoring_method(source, data["physics"])
                claim = seal(ledger(), plan, fingerprint, method=method, published=published)
                record(folder / "claim.json", claim)
                groups["primary"] = evaluate("primary")
                groups["unfamiliar"] = evaluate("unfamiliar")

        result = dict(id=plan["id"], hypothesis=plan["hypothesis"], train=plan["train"],
                      selection=plan["selection"], fixedSlot=frozen["fixedSlot"], **sweep,
                      groups=groups, data=data, resources=resources, environment=environment,
                      fingerprint=fingerprint)
        if control:
            result["control"] = control["name"]
        if preview:
            result.update(decision="Stopped at validation. This run has no final scores.",
                          next="Leave both final groups closed under this plan." if plan.get("validationOnly")
                          else "Check the study's decision rule before using --resume for final evaluation.")
        else:
            decision, next_test = interpretation(groups)
            result.update(decision=decision, next=next_test, claim=claim)
        stage(checkpoint, lambda: result)
        record(summary, result)
        print(result["decision"])
        return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=PILOT, help="JSON plan (default: pilot.json)")
    parser.add_argument("--replay", action="store_true", help="Verify a published result using its exact frozen weights")
    parser.add_argument("--resume", action="store_true", help="Continue an interrupted or validation-only run")
    parser.add_argument("--validate-only", action="store_true", help="Freeze and validate without final evaluation")
    parser.add_argument("--live", action="store_true", help="Print checkpoint metrics as training proceeds")
    parser.add_argument("--repeat", metavar="NAME", help="Run a fresh fit in a named folder using the shared cache")
    parser.add_argument("--max-seconds", type=int, help="Wall time budget for this attempt, up to 3600 seconds")
    parser.add_argument("--no-report", action="store_true", help="Finish with JSON only")
    try:
        args = parser.parse_args()
        summary = run(args)
        print(summary)
        if not args.no_report:
            from report import render
            if args.replay:
                target = RUNS / summary.parent.name / "replay.html"
                target.parent.mkdir(exist_ok=True, parents=True)
            else:
                target = summary.with_name("validation.html" if summary.stem == "validation" else "report.html")
            target.write_text(render(json.loads(summary.read_bytes())), encoding="utf-8")
            print(target)
    except (TimeoutError, subprocess.TimeoutExpired):
        parser.exit(124, "Time budget reached. Increase --max-seconds. For training, also use --resume.\n")
    except PackageNotFoundError:
        parser.exit(1, "Run ./research/setup.sh --intelligence and use research/intelligence/.venv/bin/python.\n")
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()

"""Run the two matched opening studies with the same splits, gate and replay checks."""
import argparse
import json
import subprocess
from pathlib import Path
from time import perf_counter

from early_transfer import PANELS, sha
from forecast import ROOT
from opening_scores import decision, summarize
from protocol import digest, exclusive, save, seal
from run import ledger, record, worker

HERE = Path(__file__).resolve().parent
COMMON = ("../opening_study.py", "../opening_scores.py", "../early_transfer.py", "../sight.py",
          "../early.py", "../forecast.py", "../calibrate.ts", "../../../experiments/run.py",
          "../../../experiments/protocol.py", "../../../../simulation-engine/batch.ts")


def read(path):
    return json.loads(path.read_bytes())


def published_claims():
    # Worktrees share one ledger. A new clone starts with the checked-in studies.
    paths = [*HERE.glob("*/results/summary.json"), *HERE.glob("results/*/summary.json"),
             *(HERE.parents[1] / "experiments/results").glob("*/summary.json")]
    return [summary["claim"] for summary in map(read, paths) if "claim" in summary]


class Study:
    def __init__(self, folder, start, candidate, reference, step_ms, methods, sources, *, extra=None):
        self.folder = folder
        self.output = ROOT / folder.name
        self.results = folder / "results"
        self.start = start
        self.candidate = candidate
        self.reference = reference
        self.step_ms = step_ms
        self.methods = methods
        self.sources = sources
        self.conditions = {"opening": (PANELS, {}), **(extra or {})}
        # All groups reuse one range. Claim it just once.
        self.plan = dict(id=folder.name, first=start + 40000, primary=20000, unfamiliar=0,
                         panels=[p for names, _ in self.conditions.values() for p in names])

    def simulation(self, local=False):
        name = "simulationFingerprint" if local else "physicsFingerprint"
        engine = subprocess.check_output(["node", "--input-type=module", "-e",
            f"import {{ {name} }} from './simulation-engine/batch.ts'; console.log({name}())"],
            text=True, timeout=15).strip()
        return digest([engine, {p: sha(self.folder / p) for p in self.sources}])

    def method(self):
        files = (*COMMON, "protocol.md", "motion.py", "study.py")
        return digest([self.plan, self.simulation(), {f: sha(self.folder / f) for f in files}])

    def simulate(self, phase, first, n, deadline, **extra):
        return worker("node", self.folder / "trials.ts", self.output, deadline=deadline,
                      phase=phase, first=first, n=n, **extra)

    def cached(self, folder, signature, first, n, deadline):
        path = folder / f"{first}-{n}.json"
        key = [signature, first, n]
        try:
            block = read(path)
            rows = block["rows"]
            if len(rows) == n and block["hash"] == digest([key, rows]):
                return rows, n
        except (FileNotFoundError, KeyError, ValueError, TypeError):
            pass
        rows = self.simulate("practice", first, n, deadline)
        if len(rows) != n:
            raise ValueError("Incomplete practice block")
        save(path, dict(hash=digest([key, rows]), rows=rows))
        return rows, 0

    def training(self, deadline):
        folder = self.output / "practice"
        folder.mkdir(parents=True, exist_ok=True)
        signature = self.simulation(local=True)
        rows, reused = [], 0
        start = perf_counter()
        for offset in range(10000, 14000, 500):
            batch, hits = self.cached(folder, signature, self.start + offset, 500, deadline)
            rows.extend(batch)
            reused += hits
        if self.simulation(local=True) != signature:
            raise ValueError("Simulation changed during practice")
        print(f"Practice took {perf_counter() - start:.2f}s. Reused {reused} of {len(rows)} openings.", flush=True)
        return rows

    def score(self, first, n, deadline, *, models=None, choices=None):
        if (models is None) == (choices is None):
            raise ValueError("Supply models or saved choices")
        if choices is not None and choices.keys() != self.conditions.keys():
            raise ValueError("Expected choices for every release condition")
        groups, actions = {}, {}
        for key, (names, options) in self.conditions.items():
            if models is not None:
                fitted, choose = models
                # One decision per opening is reused for all post-release responses.
                views = self.simulate("views", first, n, deadline, **options)
                actions[key] = choose(fitted, views)
            else:
                actions[key] = choices[key]
            selected = actions[key]
            if set(selected) != set(self.methods) or any(len(v) != n for v in selected.values()):
                raise ValueError("Incomplete opening choices")
            # The worker also checks legal start times before simulating the first play.
            rows = self.simulate("score", first, n, deadline, choices=selected, **options)
            if len(rows) != n or any(set(r) != set(names) for r in rows):
                raise ValueError("Incomplete response group")
            for name in names:
                groups[name] = summarize(first, [r[name] for r in rows],
                                         self.candidate, self.reference, self.step_ms)
        return groups, actions

    def check_gate(self, groups):
        comparison = groups["intermediate"]["versus"][self.reference]
        if comparison["won"] + comparison["lost"] == 0:
            raise ValueError("No primary reception changed in validation. Keep confirmation closed.")

    def validate(self, frozen, deadline, models):
        groups, actions = self.score(self.start + 30000, 2000, deadline, models=models)
        result = dict(frozen=digest(frozen), choices=digest(actions), groups=groups)
        record(self.output / "validation.json", result)
        return result

    def confirm(self, frozen, deadline, *, models=None):
        if frozen != read(self.results / "frozen.json"):
            raise ValueError("The fit or method differs from the frozen study")
        path = self.results / "summary.json"
        published = read(path) if path.exists() else None
        choices = None
        if models is None:
            choices = read(self.results / "choices.json")
            if not published or digest(choices) != published["choices"]:
                raise ValueError("Saved choices have changed")
        if not (self.results / "validation.json").exists():
            raise ValueError("Review and save the validation result first")
        validation = read(self.results / "validation.json")
        if validation["frozen"] != digest(frozen):
            raise ValueError("Validation used a different fit")
        if models is not None and self.validate(frozen, deadline, models) != validation:
            raise ValueError("Could not reproduce validation")
        if published and published["validation"] != digest(validation):
            raise ValueError("Published validation changed")
        self.check_gate(validation["groups"])
        if self.method() != frozen["method"] or (models and sha(ROOT / "pace.json") != frozen["pace"]):
            raise ValueError("The inputs changed before scoring")
        claim = seal(ledger(), self.plan, digest(frozen), method=frozen["method"], published=published_claims())
        groups, actions = self.score(self.plan["first"], self.plan["primary"], deadline,
                                     models=models, choices=choices)
        result = dict(claim=claim, validation=digest(validation), choices=digest(actions),
                      groups=groups, decision=decision(groups, self.reference))
        if self.method() != frozen["method"] or (models and sha(ROOT / "pace.json") != frozen["pace"]):
            raise ValueError("Inputs changed during confirmation")
        if published and result != published:
            raise ValueError("The recorded results or choices did not reproduce")
        record(self.output / "choices.json", actions)
        record(self.output / "summary.json", result)
        return result

    def run(self, mode, fit, choose):
        deadline = perf_counter() + 1800
        method = self.method()
        if mode == "replay":
            frozen = read(self.results / "frozen.json")
            return self.confirm(dict(frozen, method=method), deadline)
        subprocess.run(["node", "--test", *sorted(self.folder.glob("*.test.ts"))],
                       check=True, timeout=60)
        rows = self.training(deadline)
        pace = sha(ROOT / "pace.json")
        fitted, trees = fit([r["sights"] for r in rows], [r["labels"] for r in rows])
        frozen = dict(method=method, practice=digest(rows), pace=pace, trees=trees)
        if self.method() != method or sha(ROOT / "pace.json") != pace:
            raise ValueError("Inputs changed during fitting")
        if mode == "freeze":
            record(self.output / "frozen.json", frozen)
            return dict(decision="Fit saved. Validation and confirmation remain closed.")
        if frozen != read(self.results / "frozen.json"):
            raise ValueError("The inputs or fitted models differ from the frozen study")
        if mode == "validate":
            result = self.validate(frozen, deadline, (fitted, choose))
            self.check_gate(result["groups"])
            return dict(result, decision="Validation passed. Confirmation remains closed.")
        if mode != "evaluate":
            raise ValueError("Unknown phase")
        return self.confirm(frozen, deadline, models=(fitted, choose))

    def cli(self, fit, choose):
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument("mode", choices=("freeze", "validate", "evaluate", "replay"))
        args = parser.parse_args()
        with exclusive(self.output / ".lock"):
            start = perf_counter()
            result = self.run(args.mode, fit, choose)
            print(result["decision"])
            for name, group in result.get("groups", {}).items():
                print(name, group["n"], group["versus"][self.reference])
            print(f"Completed in {perf_counter() - start:.2f} seconds.")

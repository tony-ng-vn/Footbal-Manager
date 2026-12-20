"""Compare sensing the current position with remembering a second position."""
from pathlib import Path

from motion import choose, fit
from opening_study import Study

study = Study(Path(__file__).resolve().parent, 74000000, "early", "position", 100,
              ("position", "early", "recent", "velocity"),
              ("opening.ts", "panels.ts", "trials.ts", "../opening_trials.ts", "../comparison.ts",
               "../results/policy.json", "../../../../src/pass-forecast.ts"),
              extra={"screening": (("braking",), {"brake": True})})

if __name__ == "__main__":
    study.cli(fit, choose)

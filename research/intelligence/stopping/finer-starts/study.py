"""Compare all pass starts against the same predictions restricted to even ticks."""
from pathlib import Path

from motion import choose, fit
from opening_study import Study

study = Study(Path(__file__).resolve().parent, 75000000, "fine", "masked", 50,
              ("fine", "masked", "coarse"),
              ("trials.ts", "../opening_trials.ts", "../cadence/cadence.ts", "../ceiling.ts",
               "../lead-in/panels.ts", "../comparison.ts", "../results/policy.json",
               "../../../../src/pass-forecast.ts"))

if __name__ == "__main__":
    study.cli(fit, choose)

"""Regression checks for the audit's Python fixes. Run from the repository root:
  python3 -m unittest research/rl/evals/audit/test_audit.py
"""
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(REPO / "research/rl/experiments/01-coach-plan-es"))
sys.path.insert(0, str(REPO / "research/rl/train"))
import lab  # noqa: E402
from es import evolve  # noqa: E402


class CacheKeys(unittest.TestCase):
    def test_01_match_cache_key_changes_with_the_simulator_sources(self):
        job = {"env": "11v11", "seed": 1, "seconds": 900, "home": {"label": "a"}, "away": {"label": "b"}}
        old = hashlib.sha256(json.dumps(job, sort_keys=True).encode()).hexdigest()
        self.assertNotEqual(lab.key(job), old)
        saved = lab.SOURCE
        try:
            first = lab.key(job)
            lab.SOURCE = hashlib.sha256(b"one changed byte").hexdigest()
            self.assertNotEqual(lab.key(job), first)
        finally:
            lab.SOURCE = saved



class Resume(unittest.TestCase):
    def test_es_resume_after_a_stop_between_log_and_state_keeps_one_row_per_generation(self):
        fitness = lambda xs, g: [-float((x ** 2).sum()) for x in xs]  # noqa: E731
        quiet = dict(sigma=.3, population=4, log=lambda *_: None)
        with tempfile.TemporaryDirectory() as out:
            evolve(fitness, [1., 1.], out=out, generations=3, **quiet)
            log = Path(out) / "training.jsonl"
            lines = log.read_text().splitlines()
            # Generation 3 was written to the log, then the run stopped before saving its state.
            log.write_text("".join(line + "\n" for line in lines + [json.dumps({**json.loads(lines[-1]), "generation": 3})]))
            again = evolve(fitness, [1., 1.], out=out, generations=5, **quiet)
            self.assertEqual([row["generation"] for row in again["history"]], [0, 1, 2, 3, 4])


if __name__ == "__main__":
    unittest.main()

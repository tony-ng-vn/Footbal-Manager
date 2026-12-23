"""Regression checks for the audit's Python fixes. Run from the repository root:
  python3 -m unittest research/rl/evals/audit/test_audit.py
"""
import hashlib
import json
import sys
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(REPO / "research/rl/experiments/01-coach-plan-es"))
import lab  # noqa: E402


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


if __name__ == "__main__":
    unittest.main()

"""Check the comparison boundary without playing training or reserved openings."""
import os
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lab  # noqa: E402


class PlanComparisons(unittest.TestCase):
    def setUp(self):
        directory = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.dict(os.environ, FM_RL_CACHE_DIR=str(directory / "shared"), RL_WORKERS="1"))
        self.enterContext(patch.multiple(lab, CACHE=directory / "local", LEDGER=directory / "ledger.jsonl"))
        self.jobs, _ = lab.versus_jobs([lab.POSSESSION], [lab.INTENSITY], lab.seeds(lab.EXPERIMENT, "train", 1))
        self.game = {"env": "11v11", "seconds": 900, "ms": 12.4}
        self.fresh = self.enterContext(patch.object(lab.Bridge, "_fresh", return_value=[self.game]))
        self.verified = self.enterContext(patch.object(lab.Bridge, "_evaluate"))

    def test_shared_comparisons_never_import_or_replace_legacy_results(self):
        jobs = self.jobs[:1]
        with lab.Lab("train-example") as training:
            self.assertEqual(training.run(jobs), [self.game])
        path, = lab.CACHE.rglob("*.json")
        old = path.read_bytes()
        self.verified.return_value = [dict(self.game, ms=0)]
        with lab.Lab("trace") as comparison:
            self.assertEqual(comparison.run(jobs, reuse_plans=True), self.verified.return_value)
            self.assertEqual((comparison.fresh, comparison.cached), (0, 1))
            self.assertEqual(comparison.bridge.cpu_seconds, 0)
        self.verified.assert_called_once_with(jobs, os.environ["FM_RL_CACHE_DIR"])
        self.assertEqual(path.read_bytes(), old)
        del os.environ["FM_RL_CACHE_DIR"]
        with lab.Lab("trace") as local:
            self.assertEqual(local.run(jobs, reuse_plans=True), [self.game])
            self.assertIsNone(local.bridge)
        self.assertEqual(list(lab.ledger_totals()), ["train-example"])
        self.fresh.assert_called_once_with(jobs)

    def test_resume_charges_each_completed_game_once(self):
        hit = dict(self.game, ms=0)
        self.verified.side_effect = [[self.game], KeyboardInterrupt(), [hit], [self.game]]
        with lab.Lab("trace") as first, self.assertRaises(KeyboardInterrupt):
            first.run(self.jobs, reuse_plans=True)
        self.assertEqual(lab.ledger_totals()["trace"]["games"], 1)
        with lab.Lab("trace") as resumed:
            self.assertEqual(resumed.run(self.jobs, reuse_plans=True), [hit, self.game])
            self.assertEqual((resumed.fresh, resumed.cached), (1, 1))
            self.assertEqual(resumed.bridge.games, 2)
            self.assertAlmostEqual(resumed.bridge.cpu_seconds, self.game["ms"] / 1000)
        self.assertEqual(lab.ledger_totals()["trace"], {"games": 2, "simulatedMinutes": 30, "cpuSeconds": .024})
        self.assertFalse(lab.CACHE.exists())
        self.fresh.assert_not_called()

    def test_only_familiar_plan_comparisons_can_use_the_shared_pool(self):
        first, reverse = self.jobs
        private = dict(lab.POSSESSION, modules=[{"module": "private.ts"}])
        rejected = [dict(first, home=private), dict(reverse, away=private), dict(first, away=lab.LOW_BLOCK),
                    dict(first, env="3v3"), dict(first, seconds=2700), dict(first, home=dict(lab.POSSESSION, brain={})),
                    dict(first, seed=lab.seeds(lab.EXPERIMENT, "final", 1)[0])]
        rejected += [dict(first, **{field: True}) for field in ("frames", "events", "collect", "audit", "explore", "extra")]
        rejected += [dict(first, home=dict(lab.POSSESSION, roles={"7": {"attack": [value, .5]}}))
                     for value in (-0., float("inf"), float("nan"), 2**53 + 1)]
        with lab.Lab("trace") as comparison:
            for j in rejected:
                with self.subTest(job=j):
                    self.assertEqual(comparison.run([j], reuse_plans=True), [self.game])
                    self.fresh.assert_called_with([j])
            self.assertEqual((comparison.fresh, comparison.cached), (len(rejected), 0))
        self.verified.assert_not_called()
        self.assertFalse(lab.CACHE.exists())

    def test_both_orders_keep_the_complete_plan(self):
        team = lab.spec("all-roles", values=lab.numbers("intensity"), role_changes=lab.roles("intensity", ["attack", "duty"]),
                        abilities=lab.REFERENCE["abilities"]["intensity"])
        jobs, _ = lab.versus_jobs([team], [lab.INTENSITY], [self.jobs[0]["seed"]])
        self.verified.return_value = [dict(self.game, ms=0)]
        with lab.Lab("trace") as comparison:
            comparison.run(jobs, reuse_plans=True)
            self.assertEqual((comparison.fresh, comparison.cached), (0, 2))
        self.assertEqual([call.args[0][0] for call in self.verified.call_args_list], jobs)
        self.assertFalse(lab.LEDGER.exists())

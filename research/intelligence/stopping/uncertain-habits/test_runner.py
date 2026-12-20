import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import runner


class RunnerTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.enterContext(patch.object(runner, "OUTPUT", self.root))
        self.enterContext(patch.object(runner, "RESULTS", self.root / "published"))
        runner.RESULTS.mkdir()
        self.enterContext(patch.object(runner, "signature", return_value=("locked", "local")))

    @patch("runner.worker")
    def test_validation_and_evaluation_require_published_inputs(self, worker):
        for phase in ("validate", "evaluate", "replay"):
            with self.assertRaises(ValueError):
                runner.run(phase, float("inf"))
        runner.save(runner.RESULTS / "frozen.json", {"method": "different"})
        with self.assertRaisesRegex(ValueError, "method"):
            runner.run("validate", float("inf"))
        runner.save(runner.RESULTS / "frozen.json", {"method": "locked"})
        with self.assertRaisesRegex(ValueError, "validation"):
            runner.run("evaluate", float("inf"))
        worker.assert_not_called()

    @patch("runner.reserve")
    @patch("runner.score")
    def test_mismatched_validation_blocks_even_a_new_reservation(self, score, reserve):
        runner.save(runner.RESULTS / "frozen.json", {"method": "locked"})
        runner.save(runner.RESULTS / "validation.json", {"trace": "original"})
        score.return_value = {"trace": "altered"}
        with self.assertRaisesRegex(ValueError, "validation"):
            runner.run("evaluate", float("inf"))
        self.assertEqual(score.call_count, 1)
        self.assertEqual(score.call_args.args[0], "validation")
        reserve.assert_not_called()

    def test_overlapping_external_claim_fails_before_any_publication(self):
        ledger = self.root / "claims.json"
        prior = {"id": "external", "first": 78355999, "end": 78356001}
        with patch.object(runner, "ledger", return_value=ledger):
            with patch("opening_study.published_claims", return_value=[prior]):
                with self.assertRaisesRegex(ValueError, "already used"):
                    runner.reserve({"method": "locked"}, "locked")
        self.assertFalse(ledger.exists())

    @patch("runner.check_gate")
    @patch("runner.score")
    def test_the_whole_matched_range_is_reserved_before_play(self, score, gate):
        frozen = {"method": "locked"}
        validation = {"trace": "valid"}
        runner.save(runner.RESULTS / "frozen.json", frozen)
        runner.save(runner.RESULTS / "validation.json", dict(frozen=runner.digest(frozen), **validation))
        sequence = []

        def measure(phase, *args, **kwargs):
            sequence.append(phase)
            return validation if phase == "validation" else {"trace": "final"}

        score.side_effect = measure
        with patch.object(runner, "reserve", side_effect=lambda *args: sequence.append("reserve")):
            result = runner.run("evaluate", float("inf"))
        self.assertEqual(sequence, ["validation", "reserve", "confirmation"])
        gate.assert_called_once()
        self.assertEqual((result["claim"]["first"], result["claim"]["end"]), (78100000, 78356000))
        runner.save(runner.RESULTS / "summary.json", result)
        sequence.clear()
        self.assertEqual(runner.run("replay", float("inf")), result)
        self.assertEqual(sequence, ["validation", "confirmation"])
        self.assertFalse(score.call_args.kwargs.get("cache"))

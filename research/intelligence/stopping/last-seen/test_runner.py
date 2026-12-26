import unittest
from unittest.mock import patch

import runner
import publication_checks as checks


class RunTests(unittest.TestCase):
    def setUp(self):
        self.root = checks.isolate(self, runner)

    def test_interrupt_then_reuse_only_complete_compatible_openings(self):
        key, deadline = runner.signature(), float("inf")
        first = [{"seed": 12}, {"seed": 13}]
        with patch("runner.worker", side_effect=[first, TimeoutError()]):
            self.assertEqual(runner.block(12, 2, key, deadline, cache=True), first)
            with self.assertRaises(TimeoutError):
                runner.block(14, 2, key, deadline, cache=True)
        path, = (self.root / "blocks").glob("*.json")
        with patch("runner.worker", return_value=first) as worker:
            self.assertEqual(runner.block(12, 2, key, deadline, cache=True), first)
            worker.assert_not_called()
            path.write_text('{"rows": []}')
            runner.block(12, 2, key, deadline, cache=True)
            worker.assert_called_once()
            with patch("runner.signature", return_value=("locked", "new")):
                runner.block(12, 2, runner.signature(), deadline, cache=True)
            self.assertEqual(worker.call_count, 2)
        with patch("runner.worker", return_value=first[::-1]), self.assertRaisesRegex(ValueError, "opening"):
            runner.block(14, 2, key, deadline, cache=True)

    @patch("runner.score")
    def test_publish_before_use_and_recheck_validation_before_reserving(self, score):
        for phase in ("validate", "evaluate", "replay"):
            with self.assertRaisesRegex(ValueError, "frozen"):
                runner.run(phase, float("inf"))
        runner.save(runner.RESULTS / "frozen.json", {"method": "locked"})
        with self.assertRaisesRegex(ValueError, "validation"):
            runner.run("evaluate", float("inf"))
        score.assert_not_called()
        runner.save(runner.RESULTS / "validation.json", {"trace": "A"})
        score.return_value = {"trace": "B"}
        with patch("runner.reserve") as reserve, self.assertRaisesRegex(ValueError, "validation"):
            runner.run("evaluate", float("inf"))
        reserve.assert_not_called()

    @patch("runner.score")
    def test_keep_negative_validation_evidence_without_opening_confirmation(self, score):
        runner.save(runner.RESULTS / "frozen.json", {"method": "locked"})
        score.return_value = {"groups": {"higher": {"old": {"n": 0}}}}
        with self.assertRaisesRegex(ValueError, "coverage"):
            runner.run("validate", float("inf"))
        self.assertTrue((self.root / "validation.json").is_file())
        self.assertEqual(score.call_count, 1)

    def test_reserve_the_full_range_before_first_play_and_replay_without_cache(self):
        checks.check_reservation(self, runner, (78420000, 78421024))

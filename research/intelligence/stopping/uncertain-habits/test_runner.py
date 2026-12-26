import unittest
from unittest.mock import patch

import runner
import publication_checks as checks


class RunnerTest(unittest.TestCase):
    def setUp(self):
        self.root = checks.isolate(self, runner)

    def test_validation_and_evaluation_require_published_inputs(self):
        checks.require_review(self, runner)

    @patch("runner.reserve")
    def test_mismatched_validation_blocks_even_a_new_reservation(self, reserve):
        checks.reject_changed_trace(self, runner, reserve)

    def test_overlapping_external_claim_fails_before_any_publication(self):
        ledger = self.root / "claims.json"
        prior = {"id": "external", "first": 78355999, "end": 78356001}
        with patch.object(runner, "ledger", return_value=ledger):
            with patch("opening_study.published_claims", return_value=[prior]):
                with self.assertRaisesRegex(ValueError, "already used"):
                    runner.reserve({"method": "locked"}, "locked")
        self.assertFalse(ledger.exists())

    def test_the_whole_matched_range_is_reserved_before_play(self):
        checks.check_reservation(self, runner, (78100000, 78356000))

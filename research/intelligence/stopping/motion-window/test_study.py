import json
import tempfile
import unittest
from pathlib import Path
from time import perf_counter
from unittest.mock import patch

import study


class ReplayTests(unittest.TestCase):
    def test_cached_openings_require_an_intact_block_and_identical_sources(self):
        inputs = ("method", "runtime")
        with tempfile.TemporaryDirectory() as tmp, patch.object(study, "OUTPUT", Path(tmp)), \
             patch.object(study, "worker") as worker:
            def read(key=inputs):
                return study.block(None, 41, 2, key, perf_counter() + 10, reuse=True)
            worker.return_value = [{"seed": 41}, {"seed": 42}]
            self.assertEqual(read(), worker.return_value)
            self.assertEqual(read(), worker.return_value)
            self.assertEqual(worker.call_count, 1)
            entry, = Path(tmp).glob("blocks/*.json")
            data = json.loads(entry.read_bytes())
            data["rows"][0]["seed"] += 1
            entry.write_text(json.dumps(data))
            self.assertEqual(read(), worker.return_value)
            read(("method", "other runtime"))
            self.assertEqual(worker.call_count, 3)
            worker.return_value.reverse()
            with self.assertRaises(ValueError):
                read()

    def test_replay_requires_both_publications_and_cannot_reserve_a_range(self):
        with patch.object(study, "reserve") as reserve, patch.object(study, "signature", return_value=("m", "r")), \
             patch.object(study, "published", side_effect=[{"method": "m"}, {}, ValueError("Missing summary")]), \
             patch.object(study, "score") as score:
            with self.assertRaisesRegex(ValueError, "Missing summary"):
                study.run("replay", None, perf_counter() + 10)
            reserve.assert_not_called()
            score.assert_not_called()

    def test_validation_mismatch_never_opens_confirmation(self):
        with patch.object(study, "reserve") as reserve, patch.object(study, "signature", return_value=("m", "r")), \
             patch.object(study, "published", side_effect=[{"method": "m"}, {}]), \
             patch.object(study, "score", return_value={}) as score, \
             patch.object(study, "RESULTS", Path("/no-published-results")):
            with self.assertRaisesRegex(ValueError, "validation"):
                study.run("evaluate", None, perf_counter() + 10)
            reserve.assert_not_called()
            self.assertEqual(score.call_count, 1)

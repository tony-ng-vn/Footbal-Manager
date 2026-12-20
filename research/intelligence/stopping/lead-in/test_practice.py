"""Check reuse and the velocity diagnostic without generating real practice starts."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import practice


class PracticeTest(unittest.TestCase):
    def test_rebuild_only_stale_or_incomplete_practice_rows(self):
        rows = [{"sights": [1], "labels": [0]}]
        with TemporaryDirectory() as d, patch.object(practice.study, "simulate", return_value=rows) as simulate:
            folder = Path(d)

            def read(source="original"):
                return practice.study.cached(folder, source, 11, 1, 0)

            self.assertEqual(read(), (rows, 0))
            self.assertEqual(read(), (rows, 1))
            self.assertEqual(simulate.call_count, 1)
            path, = folder.iterdir()
            path.write_bytes(path.read_bytes().replace(b'"labels":[0]', b'"labels":[1]'))
            self.assertEqual(read(), (rows, 0))
            path.write_text('{"incomplete"')
            self.assertEqual(read(), (rows, 0))
            self.assertEqual(read("changed"), (rows, 0))
            self.assertEqual(simulate.call_count, 4)
            simulate.return_value = []
            with self.assertRaisesRegex(ValueError, "Incomplete"):
                read("again")
            self.assertEqual(read("changed"), (rows, 1))

    @patch("forecast.read", return_value=[[.8, .25, 12]])
    def test_measure_physical_speed_error_even_after_the_defender_changes_sides(self, _):
        sights = [[[.7, .3, .3, across / 8, 0, -.5] for across in [.4, .1, -.2]]]
        summary = practice.errors(sights, .1)
        self.assertEqual(summary["position"]["mean"], 3)
        self.assertEqual(summary["early"]["max"], 0)
        self.assertEqual(summary["recent"]["max"], 0)
        sights[0][1][3] = .3 / 8
        self.assertEqual(practice.errors(sights, .1)["recent"]["mean"], 2)

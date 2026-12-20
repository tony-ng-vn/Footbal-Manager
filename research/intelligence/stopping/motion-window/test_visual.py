import unittest

from visual import METHODS, bars


class ErrorBars(unittest.TestCase):
    def test_interrupted_forecasts_are_distinct_from_perfect_forecasts(self):
        def group(values):
            return {"errors": {"all": values}}
        empty = group(None)
        perfect = group(dict.fromkeys(METHODS, 0))
        self.assertEqual(bars({".64": empty, ".86": empty}).count("No uninterrupted forecasts"), 2)
        panel = bars({".64": empty, ".86": perfect})
        self.assertEqual(panel.count("No uninterrupted forecasts"), 1)
        self.assertEqual(panel.count('style="width:0.0000%"'), len(METHODS))

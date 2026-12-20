"""Exercise the report without the trainer, browser or a simulation cache."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class OfflineReport(unittest.TestCase):
    def test_render_saved_summary_with_expiry_and_no_new_simulations(self):
        now = dict(received=3, clean=3, delayed=0, expiry=0, won=0, lost=0, delta=0, ci95=None)
        fewer = dict(now, received=2, clean=2, delayed=1, expiry=1, lost=1,
                     delta=-.05, ci95=[-.148, .048])
        forecast = dict(now, received=5, delayed=3, won=2, delta=.10, ci95=[-.035, .235], p=.5)
        scores = dict(immediate=now, wait=now, fixed=now, forecast=forecast, selected=fewer)
        example = dict(seed=21, runTicks=4, slot=11, immediate=True, selected=False,
                       forecastSlot=3, forecast=True)
        history = [dict(epoch=0, received=1, bce=.7, gradient=None),
                   dict(epoch=1, received=3, bce=.6, gradient=.2)]
        candidate = dict(name="go", mode="repeated", seed=1, hidden=4, lr=.02, batch=8,
                         epoch=1, received=3, lost=0, history=history)
        groups = dict(primary=dict(n=20, first=21, scores=scores, examples=[example]),
                      validation=dict(n=20, first=1, scores=dict(scores, selected=now), examples=[]),
                      unfamiliar=dict(n=20, first=41, scores=scores, examples=[]))
        result = dict(id="test", hypothesis="a <script> or b", selected="go", fixedSlot=0,
                      train=8, selection=4, candidates=[candidate, dict(candidate, name="alt")], groups=groups,
                      data=dict(seconds=0, simulated=0, reusedRows=12, workers=0),
                      resources=dict(seconds=1, cpuSeconds=.5, peakMiB=20, attempts=2, interrupted=1),
                      decision="Keep testing.", next="Try again.", fingerprint="abc")
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory, "summary.json")
            source.write_text(json.dumps(result))
            subprocess.run([sys.executable, Path(__file__).with_name("report.py").resolve(), source],
                           cwd=directory, check=True, stdout=subprocess.DEVNULL)
            page = source.with_name("report.html").read_text()
            self.assertEqual(json.loads(source.read_text()), result)
            self.assertNotIn("<script>", page)
            self.assertIn("&lt;script&gt;", page)
            overview = page.split("</summary>", 1)[0]
            self.assertIn("Frozen forecast", overview)
            self.assertIn("+23.50", overview)
            self.assertIn('data-label="Forecast start">300 ms</td>', page)
            self.assertIn("2 models tied", page)
            self.assertIn("1 interrupted", page)
            self.assertIn("-5.00", page)
            self.assertIn("-14.80", page)
            self.assertIn('data-label="Model start">Expired</td>', page)
            self.assertNotIn("1,100 ms", page)


if __name__ == "__main__":
    unittest.main()

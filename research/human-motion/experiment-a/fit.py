"""Optional offline calibration. Run here with Python, SciPy and Node 24."""
from pathlib import Path
from subprocess import Popen, PIPE
import json
import numpy as np
from scipy.optimize import least_squares

# Parameter ranges in metres, radians and seconds. Zero is the original fit.
names = ('back width rise drop lift travel release land height settle '
         'twist kneeTurn splay sway').split()


def parameters(values):
    return dict(zip(names, values.tolist(), strict=True))


def solve(twist, sway, penalty, knee_weight):
    limits = np.array([.19, .12, .12, .08, .1, .25, .04, .03, .12, .04,
                       twist, .55, .5, sway])
    with Popen(['node', 'residuals.mjs', str(knee_weight)], stdin=PIPE,
               stdout=PIPE, text=True) as worker:
        def residual(x):
            print(json.dumps(parameters(x * limits)), file=worker.stdin, flush=True)
            errors = json.loads(worker.stdout.readline())
            return np.r_[errors, penalty * x]

        result = least_squares(residual, np.zeros(len(limits)), bounds=(-1, 1),
                               loss='soft_l1', f_scale=6, max_nfev=80)
        worker.stdin.close()
        if not result.success:
            raise RuntimeError(result.message)
        return parameters((result.x * limits).round(7))


fits = {
    'wideBounds': solve(.7, .12, 5, 1),
    'restricted': solve(.32, .085, 6, 1),
    'kneePriority': solve(.32, .085, 6, 2),
}
Path('fits.json').write_text(json.dumps(fits, indent=2) + '\n')

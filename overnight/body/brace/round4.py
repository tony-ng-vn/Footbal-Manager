"""Sequential development challengers. The first rule stays frozen in support.py."""
from math import exp, hypot

from support import INITIAL, support_check

RULES = dict(INITIAL)


def margin(s):
    """Allow 340 ms of support, then the old two-foot span, in a pendulum proxy.

    X(t) = p + (X(0)-p) exp(t/tau), p in the loaded sole. Requiring X(t)
    inside two parallel foot boxes' hull gives a box plus the shortened
    inter-foot segment. Evaluate all three pairs of separating axes in 2D.
    """
    portion = exp(-.340 / s.tau_s)
    dx, dy = s.other_m
    edges = []
    for x, h, d in zip(s.local_m, s.half_m, s.other_m):
        shift = portion*d
        edges.extend((h + max(shift, 0.) - x, h - min(shift, 0.) + x))
    length = hypot(dx, dy)
    if length:
        x, y = s.local_m
        hx, hy = s.half_m
        edges.append((hx*abs(dy) + hy*abs(dx) - abs(x*dy - y*dx)) / length)
    return min(edges)


def finite(s, waited):
    return support_check(s) or ('go' if margin(s) >= 0 else 'outside return margin')


RULES['finite'] = finite


def retry(s, waited):
    result = finite(s, waited)
    return result if waited or result == 'go' else 'wait'


RULES['retry'] = retry


def contact(s, waited):
    # Existing 20 N loaded-sole convention, expressed for the fixed lab body.
    # The independent score still requires 35 percent of body weight at impact.
    if min(s.now_bw, s.mean_bw) < 20. / (75. * 9.81):
        problem = 'no loaded support'
    elif s.worst_deg > 8.:
        problem = 'recent tilt'
    elif margin(s) < 0:
        problem = 'outside return margin'
    else:
        return 'go'
    return problem if waited else 'wait'


RULES['contact'] = contact

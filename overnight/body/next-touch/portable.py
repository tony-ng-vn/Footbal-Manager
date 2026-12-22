"""Export recorded lab samples or inspect them with the Python standard library."""
import argparse
import gzip
import json
from pathlib import Path


def inspect(path):
    """Works without a checkout, MuJoCo or a renderer."""
    with gzip.open(path, 'rt') as src:
        bundle = json.load(src)
    print(bundle['lab'], bundle['axes'])
    for trial in bundle['trials']:
        print(trial['panel'], trial['index'], trial['case']['seed'], trial['case']['target'])
        for name, arm in trial['arms'].items():
            result = arm['outcome']
            score = result.get('score', {})
            frames = arm['frames']
            assert frames[0]['sample'] == 0 and frames[-1]['sample'] == trial['case']['onset'] + 2500
            assert all(x['sample'] < y['sample'] for x, y in zip(frames, frames[1:]))
            for f in frames:
                assert len(f['body_q']) == 34 and len(f['body_v']) == 33
                assert len(f['ball_q']) == 7 and len(f['ball_v']) == 6
                if f is not frames[-1]:
                    assert len(f['motor_Nm']) == 27
            print(' ', name, score.get('status', 'no return request'),
                  'exit degrees', score.get('heading_deg'), 'fall ms', result['fall_ms'],
                  'loaded mm', result['soles_mm'], 'frames', len(frames))


def capture(track, outcome):
    import numpy as np
    from receiving import TICK, clock

    last = len(track.q) - 1
    samples = set(range(0, last, TICK)) | {last, track.case.onset}
    if track.case.counter:
        samples.add(track.case.onset + 100)
    if outcome['fall_ms'] is not None:
        samples.add(track.case.onset + outcome['fall_ms'] // 2)
    if outcome.get('score', {}).get('after') is not None:
        samples.add(outcome['score']['after'])
    cmd = outcome['command']
    if cmd:
        samples.update(x for x in (cmd['start'], cmd['cancelled'], cmd['first_motor'],
                                   cmd['last_motor']) if x is not None)
        for f in cmd['flight']:
            samples.update((f['lift'], f['land']))
        samples.add(int(np.abs(track.neutral - track.motor).max(axis=1).argmax()))
    # Preserve all solved player-contact intervals in the receiving window.
    if track.episodes:
        first = track.episodes[0]['start']
        for e in track.episodes:
            if e['start'] <= first + 250:
                samples.update(range(max(0, e['start'] - 1), min(e['stop']+2, last+1)))
        samples.update(range(first, min(last, first+251), 5))
    frames = []
    def rounded(x):
        return np.round(x, 6).tolist()
    for k in sorted(samples):
        frame = dict(**clock(k), body_q=rounded(track.q[k, :-7]), body_v=rounded(track.v[k, :-6]),
                     ball_q=rounded(track.q[k, -7:]), ball_v=rounded(track.v[k, -6:]),
                     sole_m=rounded(track.sole[k]), sole_R=rounded(track.rotation[k]),
                     slip_mm=rounded(1000*(track.travel[k] - track.travel[min(k, track.case.onset)])))
        if k < last:
            frame.update(motor_Nm=rounded(track.motor[k]), load_N=rounded(track.load[k]),
                         body_on_ball_Ns=rounded(track.impulse[k]), turf_on_ball_Ns=rounded(track.turf[k]))
            if np.any(track.motor[k] != track.neutral[k]):
                frame['same_pose_delta_Nm'] = rounded(track.motor[k] - track.neutral[k])
        frames.append(frame)
    return dict(outcome=outcome, frames=frames)


def export(path, specs):
    from trial import Case, compare, simulate
    from receiving import pilot

    model = pilot.plain
    out = dict(lab='MuJoCo lab, stationary receiver, no match or mesh',
               axes='+x forward, +y left, +z up, SI units, left sole first.',
               player='receiver', hz=500, ball_kg=.43, ball_radius_m=.11,
               motor_order=[model.joint(i+1).name for i in range(model.nu)],
               cap_Nm=model.actuator_ctrlrange.tolist(),
               fields=[
                   'q starts with xyz metres and quaternion wxyz. Body q then has 27 hinge radians.',
                   'v starts with xyz m/s and local angular rad/s. Body v then has 27 hinge rates.',
                   'Each pose precedes its 2 ms interval. An onset sample already includes the shoulder impulse.',
                   'Motor values equal the 27 solved actuator torques and commands. Delta compares to neutral at this pose.',
                   'Sole_R maps box coordinates into the world. Slip is cumulative after onset.',
                   'Contact impulses and loads belong only to this interval. Episode stop is exclusive.',
                   '20 Hz and 120 Hz clock labels are for inspection. Use sample differences for elapsed time.',
                   'Samples are rounded to six decimals. Sparse frames are for inspection, not a restart state.'
               ], trials=[])
    for spec in specs:
        source, index, names = spec.rsplit(':', 2)
        report = json.loads(Path(source).read_text())
        row = report['rows'][int(index)]
        case = Case(**{k: v for k, v in row['case'].items() if k != 'target'})
        base = simulate(case, 'early_brace')
        if base.row != row['passive']:
            raise ValueError('Passive replay differs')
        arms = {'passive': capture(base, base.row)}
        for name in names.split(','):
            if name == 'recovery':
                track = simulate(case, 'recovery')
                result = track.row
            else:
                lane = row[name]['score']['lane_deg']
                track = simulate(case, report['response'], lane, cancel=name == 'cancel')
                result = track.row | dict(score=compare(track, base, lane))
            if result != row[name]:
                raise ValueError(f'Replay differs for {name}')
            arms[name] = capture(track, result)
        out['trials'].append(dict(panel=report['group'], index=int(index),
                                  case=row['case'], response=report['response'], arms=arms))
    raw = json.dumps(out, allow_nan=False, separators=(',', ':')).encode()
    path.write_bytes(gzip.compress(raw, compresslevel=5, mtime=0))
    inspect(path)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('pairs', nargs='*', help='panel.json:zero-based-index:primary,contrary,cancel')
    args = parser.parse_args()
    if args.pairs:
        export(args.archive, args.pairs)
    else:
        inspect(args.archive)

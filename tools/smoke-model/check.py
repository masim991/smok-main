"""Runs the model of the app on Apple Watch recordings made with the Sensor Logger app.

    python -I tools/smoke-model/check.py RECORDINGS              what the model finds
    python -I tools/smoke-model/check.py RECORDINGS --save DATA  also write them for train.py
    python -I tools/smoke-model/check.py --selftest

RECORDINGS is an exported .zip, its unpacked folder, or a folder of several. CSV export, with "Wrist Motion" on.
What was smoking: notes in the recording that contain "시작" and "끝" (or "start" and "end"), one pair a cigarette.
Without such notes, all of a recording with "흡연" or "smok" in its name, and nothing of any other.
Files: https://github.com/tszheichoi/awesome-sensor-logger (UNITS.md, COORDINATES.md), read 2026-12-29.
"""
import csv, io, json, sys, tempfile, zipfile
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
import train as T

MOTION, NOTES = 'WristMotion.csv', 'Annotation.csv'


def recordings(path):
    """name, {file name: text}"""
    if path.is_file():
        with zipfile.ZipFile(path) as z:
            inside = {Path(n).name: n for n in z.namelist()}
            return [(path.stem, {f: z.read(inside[f]).decode('utf-8-sig') for f in (MOTION, NOTES) if f in inside})]
    if (path / MOTION).exists():
        return [(path.name, {f: (path / f).read_text('utf-8-sig') for f in (MOTION, NOTES) if (path / f).exists()})]
    return [r for p in sorted(path.iterdir()) if p.suffix == '.zip' or p.is_dir() for r in recordings(p)]


def smoking_times(name, notes, first, last):
    out, start = [], None
    for at, text in notes:
        begins, ends = any(w in text.lower() for w in ('시작', 'start')), any(w in text.lower() for w in ('끝', 'end'))
        if begins == ends: continue
        if begins == (start is not None): sys.exit(f'{name}: the notes for start and end do not alternate near second {at - first:.0f}')
        if begins: start = at
        else: out.append((start, at)); start = None
    if start is not None: sys.exit(f'{name}: the last start has no end')
    if not out and any(w in name.lower() for w in ('흡연', 'smok')): return [(first, last)]
    return out


def read(name, files):
    if MOTION not in files: sys.exit(f'{name}: no {MOTION}. Turn on "Wrist Motion" and export as CSV.')
    rows = list(csv.DictReader(io.StringIO(files[MOTION])))
    if len(rows) < 2: sys.exit(f'{name}: {MOTION} is empty')
    ns = lambda r: int(r['time']) / 1e9
    t = np.array([ns(r) for r in rows])
    part = lambda kind: np.array([[float(r[kind + axis]) for axis in 'XYZ'] for r in rows])
    gravity = part('gravity')
    size = np.median(np.linalg.norm(gravity, axis=1))
    a = gravity + part('acceleration')
    # Apple gives g and the opposite direction. With "Standardise Units & Frames" on, the app has already changed both.
    if .9 < size < 1.1: a = a * -9.80665
    elif not 9 < size < 10.6: sys.exit(f'{name}: gravity is {size:.2f}, neither g nor m/s2')
    order = np.argsort(t, kind='stable')
    t, a = t[order], a[order]
    notes = sorted((ns(r), r.get('text') or '') for r in csv.DictReader(io.StringIO(files.get(NOTES, 'time,text\n'))))
    times = smoking_times(name, notes, t[0], t[-1])
    return t - t[0], a, np.array(times).reshape(-1, 2) - t[0]


def app_model(F, model):
    out = []
    for net in model['nets']:
        x = (F - np.array(net['mean'])) / np.array(net['scale'])
        for i, layer in enumerate(net['layers']):
            x = x @ np.array(layer['w']) + np.array(layer['b'])
            x = np.maximum(x, 0) if i < len(net['layers']) - 1 else 1 / (1 + np.exp(-x))
        out.append(x[:, 0])
    return np.mean(out, 0)


def main(path, save):
    model = json.loads((T.ROOT / 'lib' / 'smokeModel.json').read_text('utf-8'))
    rule = tuple(model['rule'][k] for k in ('threshold', 'puffs', 'withinMin'))
    total, hours = np.zeros(3, int), 0
    clock = lambda s: f'{int(s // 60)}:{int(s % 60):02d}'
    for name, files in recordings(path):
        t, a, times = read(name, files)
        F, mid = T.features(t, a)
        if not len(F): sys.exit(f'{name}: too short, or fewer than {T.HZ} samples a second')
        p = app_model(F, model)
        result = T.score([(mid, p, times)], rule)
        found = [e for e in T.episodes(mid, p, *rule) if e[1] - e[0] <= T.MAX_ALARM]
        total += result; hours += t[-1] / 3600
        print(f'{name}: {clock(t[-1])} long, {len(t) / t[-1]:.0f} a second')
        print('  smoked', ', '.join(f'{clock(x)}-{clock(y)}' for x, y in times) or 'never', '| model says', ', '.join(f'{clock(x)}-{clock(y)}' for x, y in found) or 'never')
        print(f'  found {result[0]}, false {result[1]}, missed {result[2]}')
        if np.median(a[:, 2]) < -2: print('  CAREFUL: the watch faces down most of the time. Update Sensor Logger and turn "Standardise Units & Frames" off, then record again.')
        if save:
            y = np.zeros(len(t), int)
            for x, z in times: y[(t >= x) & (t <= z)] = 1
            target = save / f'me_{name}.csv'
            with open(target, 'w', encoding='utf-8', newline='') as f:
                w = csv.writer(f); w.writerow(['t', 'x', 'y', 'z', 'smoking'])
                w.writerows([f'{s:.3f}', *(f'{v:.4f}' for v in row), k] for s, row, k in zip(t, a, y))
            T.read_csv(target)  # stops here if train.py would not take it
            print('  saved', target)
    if not hours: sys.exit(f'No recordings in {path}')
    print(f'all: found {total[0]}, false {total[1]}, missed {total[2]} in {hours:.1f} hours')


def selftest():
    samples = np.array(json.loads((T.ROOT / 'tests' / 'fixtures' / 'smoke-model.json').read_text('utf-8'))['samples'])
    t, a = samples[:, 0], samples[:, 1:]
    g = np.tile([0, 0, 9.80665], (len(t), 1))
    start = 1_798_000_000_000_000_000
    line = lambda s, *rest: ','.join(map(str, [start + round(s * 1e9), *rest]))
    head = 'time,seconds_elapsed,' + ','.join(k + x for k in ('gravity', 'acceleration') for x in 'XYZ')
    for factor in (-1 / 9.80665, 1):
        rows = '\n'.join([head, *(line(s, s, *(v * factor), *((w - v) * factor)) for s, v, w in zip(t, g, a))])
        notes = '\n'.join(['time,seconds_elapsed,text', line(t[0] + 5, 5, '흡연 시작'), line(t[0] + 20, 20, '흡연 끝')])
        with tempfile.TemporaryDirectory() as d:
            with zipfile.ZipFile(Path(d) / 'day.zip', 'w') as z: z.writestr(MOTION, rows); z.writestr(NOTES, notes)
            (name, files), = recordings(Path(d))
        got_t, got_a, times = read(name, files)
        assert np.allclose(got_t, t - t[0], atol=1e-3) and np.allclose(got_a, a, atol=1e-6), factor
        assert np.allclose(times, [[5, 20]], atol=1e-3), times
    assert smoking_times('흡연 1', [], 0, 9) == [(0, 9)] and smoking_times('커피', [], 0, 9) == []
    print('ok')


if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if x not in ('--selftest', '--save')]
    if '--selftest' in sys.argv: selftest()
    elif len(args) != 1 + ('--save' in sys.argv): sys.exit(__doc__)
    else: main(Path(args[0]), Path(args[1]) if '--save' in sys.argv else None)

"""Trains the small smoking model of the app and writes lib/smokeModel.json.

    python -I tools/smoke-model/train.py DATA_FOLDER            test only
    python -I tools/smoke-model/train.py DATA_FOLDER --write    also replace the model, unless it got worse

DATA_FOLDER holds
  *.npz  prepared recordings: F features, t window centres (s), y smoking windows, sessions n x 2 (s)
         lab_*  every puff is marked, only for training; no_*  never smoking, only for training
         free_PERSON_*  whole days with the smoking times: tested, and trained on outside those times
  *.csv  new recordings named PERSON_anything.csv, PERSON being a code that ends up in the model file, not a name, with the header t,x,y,z,smoking:
         seconds, m/s2 with gravity as Android reports it (Apple's g times -9.80665), 1 from lighting to
         putting out, else 0. They are used like free_*
Needs numpy, scikit-learn, joblib and threadpoolctl.
The current model was trained on SED and SED-FL (https://doi.org/10.5281/zenodo.4507451) and six people of
Glucdict (https://doi.org/10.6084/m9.figshare.25939312.v1), both CC BY 4.0.
"""
import csv, datetime, itertools, json, sys
from pathlib import Path
import numpy as np
from joblib import Parallel, delayed
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

# The same steps as lib/smokeModel.ts, which reads these numbers from the JSON.
HZ, WIN, BINS, LOW, PUFF_GAP, MERGE, MAX_ALARM = 6, 6, 6, 4, 6, 180, 1800
NETS = 5  # one small net changes too much from run to run
RULES = list(itertools.product([.5, .7, .8, .9, .95, .98, .99], [3, 4, 5, 6, 8], [4, 6, 8]))
# The watch on the other wrist, upside down, or both.
FLIPS = np.array([[1, 1, 1], [-1, 1, 1], [-1, -1, 1], [1, -1, 1]], np.float32)
ROOT = Path(__file__).resolve().parents[2]


def features(t, a, step=1.0):
    t, a = np.asarray(t, float), np.asarray(a, float)
    keep = np.r_[True, np.diff(np.floor(t * HZ)) != 0]
    t, a = t[keep], a[keep]
    starts = np.arange(t[0], t[-1] - WIN, step)
    cut = np.searchsorted(t, starts[:, None] + np.arange(BINS + 1) * WIN / BINS)
    n = np.diff(cut, axis=1)
    ok = n.min(1) >= LOW
    cut, n, starts = cut[ok], n[ok][:, :, None], starts[ok]
    s1 = np.vstack([np.zeros((1, 3)), np.cumsum(a, 0)])
    s2 = np.vstack([np.zeros((1, 3)), np.cumsum(a ** 2, 0)])
    m = (s1[cut[:, 1:]] - s1[cut[:, :-1]]) / n
    sd = np.sqrt(np.maximum((s2[cut[:, 1:]] - s2[cut[:, :-1]]) / n - m ** 2, 0))
    k = len(starts)
    return np.concatenate([m.reshape(k, -1), sd.reshape(k, -1), m.max(1) - m.min(1), m.std(1), sd.mean(1)], 1), starts + WIN / 2


def read_csv(path):
    rows = np.array([[float(r[c]) for c in ('t', 'x', 'y', 'z', 'smoking')] for r in csv.DictReader(open(path, encoding='utf-8-sig'))])
    if len(rows) < 2 or not np.isfinite(rows).all(): sys.exit(f'{path}: empty, or a value is not a number')
    if not np.isin(rows[:, 4], [0, 1]).all(): sys.exit(f'{path}: smoking must be 0 or 1')
    t, y = rows[:, 0], rows[:, 4] == 1
    if (np.diff(t) < 0).any(): sys.exit(f'{path}: t must not go back')
    if np.median(np.diff(t)) > 1 / HZ: sys.exit(f'{path}: needs at least {HZ} samples a second, with t in seconds')
    g = np.median(np.linalg.norm(rows[:, 1:4], axis=1))
    if not 8 < g < 12: sys.exit(f'{path}: gravity should be about 9.8 m/s2, found {g:.2f}')
    F, mid = features(t, rows[:, 1:4])
    edge = np.flatnonzero(np.diff(np.r_[0, y.astype(int), 0]))
    return dict(F=F, t=mid, y=y[np.searchsorted(t, mid).clip(0, len(t) - 1)], sessions=np.array([(t[a], t[b - 1]) for a, b in zip(edge[::2], edge[1::2])]).reshape(-1, 2))


def fit(parts, seed):
    g = np.random.default_rng(seed)
    # Whole days say when a cigarette was smoked, not which moments are puffs, so their smoking time teaches nothing here.
    P = np.vstack([r['F'][r['y']] for r in parts if r['group'] == 'lab'])
    N = [r['F'][~r['y']] for r in parts]
    N = np.vstack([n[g.choice(len(n), min(len(n), 9000), replace=False)] if r['group'] != 'no' else n for n, r in zip(N, parts)])
    P = P[g.integers(0, len(P), len(N))]
    X, y = np.vstack([P, N]).astype(np.float32), np.r_[np.ones(len(P)), np.zeros(len(N))]
    X[:, :3 * BINS] *= np.tile(FLIPS[np.where(g.random(len(X)) < .5, 0, g.integers(1, 4, len(X)))], (1, BINS))
    order = g.permutation(len(X))
    with threadpool_limits(1):
        sc = StandardScaler().fit(X)
        net = MLPClassifier((32, 16), alpha=1e-3, batch_size=2048, learning_rate_init=4e-3, max_iter=12, random_state=seed)
        import warnings; warnings.simplefilter('ignore')
        return sc, net.fit(sc.transform(X)[order], y[order])


def predict(nets, F): return np.mean([n.predict_proba(s.transform(F))[:, 1] for s, n in nets], 0)


def episodes(t, p, th, puffs, within):
    top = np.flatnonzero((p >= th) & (p >= np.r_[p[1:], 0]) & (p >= np.r_[0, p[:-1]]))
    peaks, out = [], []
    for i in top:
        if not peaks or t[i] - peaks[-1] > PUFF_GAP: peaks.append(t[i])
    for a in range(len(peaks) - puffs + 1):
        end = peaks[a + puffs - 1]
        if end - peaks[a] > within * 60: continue
        if out and peaks[a] - out[-1][1] <= MERGE: out[-1][1] = end
        else: out.append([peaks[a], end])
    return out


def score(recs, rule):
    """found, false, missed. An alarm over 30 minutes is false and one alarm matches one cigarette: without
    this a model that marks most of the day looks perfect."""
    r = np.zeros(3, int)
    for t, p, real in recs:
        hit, false = set(), 0
        for x, y in episodes(t, p, *rule):
            match = next((i for i, (a, b) in enumerate(real) if a <= y and x <= b and i not in hit), None) if y - x <= MAX_ALARM else None
            if match is None: false += 1
            else: hit.add(match)
        r += [len(hit), false, len(real) - len(hit)]
    return r


def f1(s): return 2 * s[0] / max(1, 2 * s[0] + s[1] + s[2])


def main():
    data, write = Path(sys.argv[1]), '--write' in sys.argv
    recs = []
    for p in sorted(data.glob('*.npz')):
        group, person = p.stem.split('_')[:2]
        recs.append({**np.load(p), 'group': group, 'person': person})
    recs += [{**read_csv(p), 'group': 'free', 'person': p.stem.split('_')[0].lower()} for p in sorted(data.glob('*.csv'))]
    people = sorted({r['person'] for r in recs if r['group'] == 'free' and len(r['sessions'])})
    if len(people) < 2: sys.exit('Needs whole-day recordings with smoking from at least 2 people.')
    jobs = [(s, n) for s in [None, *people] for n in range(NETS)]
    fits = Parallel(12)(delayed(fit)([r for r in recs if r['person'] != s], n) for s, n in jobs)
    nets = {s: fits[i * NETS:(i + 1) * NETS] for i, s in enumerate([None, *people])}
    seen = {s: [(r['t'], predict(nets[s], r['F']), r['sessions']) for r in recs if r['person'] == s and r['group'] == 'free'] for s in people}
    table = {rule: {s: score(seen[s], rule) for s in people} for rule in RULES}
    # Each person is scored with nets that never saw them and with the rule that is best for the others. The
    # others' nets did see this person, so the result may be slightly too good.
    each = {}
    for s in people:
        rule = max(RULES, key=lambda r: f1(sum(table[r][o] for o in people if o != s)))
        each[s] = table[rule][s]
        print(f'person {s}: found/false/missed {table[rule][s]}')
    total = sum(each.values())
    hours = sum(np.ptp(t) for s in people for t, _, _ in seen[s]) / 3600
    result = dict(precision=round(float(total[0] / max(1, total[0] + total[1])), 3), recall=round(float(total[0] / max(1, total[0] + total[2])), 3),
                  falsePer10h=round(float(total[1] / hours * 10), 2), people={s: each[s].tolist() for s in people})
    print('held-out people:', result)
    path = ROOT / 'lib' / 'smokeModel.json'
    if path.exists() and write:
        # Compared on the people the current model was tested on; new people would make it easier or harder.
        old = json.loads(path.read_text('utf-8'))['tested']['people']
        for s, was in old.items():
            if s not in each or each[s][0] + each[s][2] < was[0] + was[2]: sys.exit(f'Recordings of {s} are missing, so the current model cannot be compared. Nothing was written.')
        before, now = f1(np.sum(list(old.values()), 0)), f1(sum(each[s] for s in old))
        print(f'same people, F1: current {before:.3f}, new {now:.3f}')
        if now < before: sys.exit('Worse than the current model. Nothing was written.')
    if not write: return
    rule = max(RULES, key=lambda r: f1(sum(table[r].values())))
    short = lambda a: [[float(f'{v:.5g}') for v in row] for row in a] if np.ndim(a) == 2 else [float(f'{v:.5g}') for v in a]
    model = dict(version=datetime.date.today().isoformat(), tested=result, hz=HZ, windowSec=WIN, bins=BINS, minPerBin=LOW,
                 rule=dict(threshold=rule[0], puffs=rule[1], withinMin=rule[2], puffGapSec=PUFF_GAP, mergeSec=MERGE, maxSec=MAX_ALARM),
                 nets=[dict(mean=short(s.mean_), scale=short(s.scale_), layers=[dict(w=short(w), b=short(b)) for w, b in zip(n.coefs_, n.intercepts_)]) for s, n in nets[None]])
    path.write_text(json.dumps(model, separators=(',', ':')) + '\n', 'utf-8', newline='\n')
    # Made-up movement with the answer of this script; the app's own calculation must match it.
    g = np.random.default_rng(0); t = np.cumsum(g.uniform(.02, .16, 700)); a = np.c_[4 * np.sin(t / 3), 6 * np.cos(t / 5), 8 + 0 * t] + g.normal(0, .5, (700, 3))
    a, t = a.round(4), t.round(4); F, mid = features(t, a)
    fixture = dict(samples=np.c_[t, a].tolist(), t=mid.round(4).tolist(), p=predict(nets[None], F).round(6).tolist())
    # Puffs in bursts and one endless run, so that joining, splitting and the 30 minute limit are all used.
    wt = np.arange(0, 20000.); wp = np.where(((g.random(20000) < .02) & ((wt // 1700) % 2 == 0) & (wt < 13000)) | ((wt > 14000) & (wt % 40 == 0)), .97, .1)
    e = episodes(wt, wp, *rule)
    fixture.update(puffs=wt[wp > .5].tolist(), windows=len(wt), episodes=[x for x in e if x[1] - x[0] <= MAX_ALARM], dropped=len([x for x in e if x[1] - x[0] > MAX_ALARM]))
    (ROOT / 'tests' / 'fixtures').mkdir(exist_ok=True); (ROOT / 'tests' / 'fixtures' / 'smoke-model.json').write_text(json.dumps(fixture, separators=(',', ':')) + '\n', 'utf-8', newline='\n')
    print('written', path)


if __name__ == '__main__': main()

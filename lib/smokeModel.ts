import weights from './smokeModel.json';

// Finds smoking in wrist movement. The weights come from tools/smoke-model/train.py, which holds the same
// calculation; tests/smoke-model.test.ts fails when the two disagree.
export type WristSample = { t: number; x: number; y: number; z: number };
export type SmokeEpisode = { start: number; end: number };
type SmokeNet = { mean: number[]; scale: number[]; layers: { w: number[][]; b: number[] }[] };
export type SmokeModel = {
  version: string; hz: number; windowSec: number; bins: number; minPerBin: number;
  // Averaged: one small net alone is unstable.
  nets: SmokeNet[];
  rule: { threshold: number; puffs: number; withinMin: number; puffGapSec: number; mergeSec: number; maxSec: number };
};

/** t in seconds, sorted; x, y, z in m/s² the way Android reports them (Apple's values in g times -9.80665). */
export function puffProbabilities(samples: WristSample[], model: SmokeModel = weights): { t: number; p: number }[] {
  const { hz, windowSec, bins, minPerBin } = model;
  const kept = samples.filter((s, i) => i === 0 || Math.floor(s.t * hz) !== Math.floor(samples[i - 1].t * hz));
  const out: { t: number; p: number }[] = [];
  if (!kept.length) return out;
  const first = kept[0].t;
  const last = kept[kept.length - 1].t;
  let from = 0;
  for (let k = 0; first + k < last - windowSec; k++) {
    const start = first + k;
    while (kept[from].t < start) from++;
    const f = windowFeatures(kept, from, start, windowSec / bins, bins, minPerBin);
    if (f) out.push({ t: start + windowSec / 2, p: model.nets.reduce((sum, net) => sum + predict(f, net), 0) / model.nets.length });
  }
  return out;
}

// Mean and spread per bin and axis, then range, spread and mean spread over the window.
function windowFeatures(s: WristSample[], from: number, start: number, binSec: number, bins: number, minPerBin: number): number[] | null {
  const mean: number[][] = [];
  const sd: number[][] = [];
  let i = from;
  for (let b = 1; b <= bins; b++) {
    const bin: number[][] = [];
    for (; i < s.length && s[i].t < start + b * binSec; i++) bin.push([s[i].x, s[i].y, s[i].z]);
    if (bin.length < minPerBin) return null;
    const stats = [0, 1, 2].map(a => spread(bin.map(v => v[a])));
    mean.push(stats.map(v => v.mean));
    sd.push(stats.map(v => v.sd));
  }
  const axes = [0, 1, 2].map(a => mean.map(m => m[a]));
  return [
    ...mean.flat(), ...sd.flat(),
    ...axes.map(m => Math.max(...m) - Math.min(...m)),
    ...axes.map(m => spread(m).sd),
    ...[0, 1, 2].map(a => spread(sd.map(v => v[a])).mean),
  ];
}

function spread(v: number[]) {
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return { mean, sd: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) };
}

function predict(features: number[], { mean, scale, layers }: SmokeNet): number {
  let v = features.map((f, i) => (f - mean[i]) / scale[i]);
  layers.forEach(({ w, b }, n) => {
    const next = b.map((bias, j) => v.reduce((sum, x, i) => sum + x * w[i][j], bias));
    v = n < layers.length - 1 ? next.map(x => Math.max(0, x)) : next;
  });
  return 1 / (1 + Math.exp(-v[0]));
}

/** Several puff-like moments within a few minutes count as one cigarette; a run longer than maxSec is something else. */
export function smokeEpisodes(windows: { t: number; p: number }[], { rule }: Pick<SmokeModel, 'rule'> = weights): SmokeEpisode[] {
  const peaks: number[] = [];
  windows.forEach(({ t, p }, i) => {
    const top = p >= rule.threshold && p >= (windows[i + 1]?.p ?? 0) && p >= (windows[i - 1]?.p ?? 0);
    if (top && (!peaks.length || t - peaks[peaks.length - 1] > rule.puffGapSec)) peaks.push(t);
  });
  const out: SmokeEpisode[] = [];
  for (let a = 0; a + rule.puffs <= peaks.length; a++) {
    const end = peaks[a + rule.puffs - 1];
    if (end - peaks[a] > rule.withinMin * 60) continue;
    const open = out[out.length - 1];
    if (open && peaks[a] - open.end <= rule.mergeSec) open.end = end;
    else out.push({ start: peaks[a], end });
  }
  return out.filter(e => e.end - e.start <= rule.maxSec);
}

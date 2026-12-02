/** Weighted k-means++ in Oklab with a fixed seed; centers are snapped to real input colors. */
import { deltaE } from '../color/oklab';
import type { WeightedColor } from './merge';
import { mulberry32 } from './random';

export function kmeansReduce(
  points: WeightedColor[],
  k: number,
  seed: number,
  iterations = 25,
): WeightedColor[] {
  const n = points.length;
  if (n <= k) return points.slice();
  const L = Float64Array.from(points, (p) => p.lab.L);
  const A = Float64Array.from(points, (p) => p.lab.a);
  const B = Float64Array.from(points, (p) => p.lab.b);
  const W = Float64Array.from(points, (p) => p.count);
  const cL: number[] = [];
  const cA: number[] = [];
  const cB: number[] = [];
  const addCenter = (i: number) => {
    cL.push(L[i] ?? 0);
    cA.push(A[i] ?? 0);
    cB.push(B[i] ?? 0);
  };
  const dist2 = (i: number, c: number) =>
    ((L[i] ?? 0) - (cL[c] ?? 0)) ** 2 +
    ((A[i] ?? 0) - (cA[c] ?? 0)) ** 2 +
    ((B[i] ?? 0) - (cB[c] ?? 0)) ** 2;

  // k-means++ seeding, weighted by pixel counts.
  const rand = mulberry32(seed);
  addCenter(0);
  const d2 = new Float64Array(n);
  for (let i = 0; i < n; i++) d2[i] = dist2(i, 0);
  while (cL.length < k) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += (d2[i] ?? 0) * (W[i] ?? 0);
    if (sum <= 0) break;
    let target = rand() * sum;
    let idx = 0;
    for (; idx < n - 1; idx++) {
      target -= (d2[idx] ?? 0) * (W[idx] ?? 0);
      if (target <= 0) break;
    }
    addCenter(idx);
    const c = cL.length - 1;
    for (let i = 0; i < n; i++) d2[i] = Math.min(d2[i] ?? 0, dist2(i, c));
  }

  const assign = new Int32Array(n).fill(-1);
  for (let it = 0; it < iterations; it++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < cL.length; c++) {
        const dd = dist2(i, c);
        if (dd < bestD) {
          bestD = dd;
          best = c;
        }
      }
      if (assign[i] !== best) {
        assign[i] = best;
        changed = true;
      }
    }
    if (!changed) break;
    const sL = new Float64Array(cL.length);
    const sA = new Float64Array(cL.length);
    const sB = new Float64Array(cL.length);
    const sW = new Float64Array(cL.length);
    for (let i = 0; i < n; i++) {
      const c = assign[i] ?? 0;
      const w = W[i] ?? 0;
      sL[c] = (sL[c] ?? 0) + (L[i] ?? 0) * w;
      sA[c] = (sA[c] ?? 0) + (A[i] ?? 0) * w;
      sB[c] = (sB[c] ?? 0) + (B[i] ?? 0) * w;
      sW[c] = (sW[c] ?? 0) + w;
    }
    for (let c = 0; c < cL.length; c++) {
      const w = sW[c] ?? 0;
      if (w > 0) {
        cL[c] = (sL[c] ?? 0) / w;
        cA[c] = (sA[c] ?? 0) / w;
        cB[c] = (sB[c] ?? 0) / w;
      }
    }
  }

  // Snap: each cluster is represented by its most frequent member (a color really in the image).
  const reps = new Map<number, WeightedColor>();
  points.forEach((p, i) => {
    const c = assign[i] ?? 0;
    const cur = reps.get(c);
    if (!cur) reps.set(c, { ...p });
    else if (p.count > cur.count || (p.count === cur.count && p.key < cur.key))
      reps.set(c, { ...p, count: cur.count + p.count });
    else cur.count += p.count;
  });
  const out = [...reps.values()];
  // Fill empty clusters with the colors farthest from the current palette (deterministic).
  const used = new Set(out.map((o) => o.key));
  while (out.length < k) {
    let far: WeightedColor | undefined;
    let farD = -1;
    for (const p of points) {
      if (used.has(p.key)) continue;
      const dd = Math.min(...out.map((o) => deltaE(o.lab, p.lab)));
      if (dd > farD) {
        farD = dd;
        far = p;
      }
    }
    if (!far) break;
    out.push({ ...far });
    used.add(far.key);
  }
  return out;
}

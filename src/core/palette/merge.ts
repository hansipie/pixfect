/** Greedy merging of perceptually near-identical colors (noise, compression, anti-aliasing). */
import { deltaE } from '../color/oklab';
import type { Oklab } from '../color/types';

export interface WeightedColor {
  key: number;
  count: number;
  lab: Oklab;
}

/** Input must be sorted by count (desc); each cluster is represented by its most frequent color. */
export function mergeNearColors(colors: WeightedColor[], threshold: number): WeightedColor[] {
  const reps: WeightedColor[] = [];
  for (const c of colors) {
    let target: WeightedColor | undefined;
    let bestD = threshold;
    for (const r of reps) {
      const dist = deltaE(c.lab, r.lab);
      if (dist < bestD) {
        bestD = dist;
        target = r;
      }
    }
    if (target) target.count += c.count;
    else reps.push({ ...c });
  }
  return reps;
}

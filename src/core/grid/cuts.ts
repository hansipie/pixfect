/** Builds cut positions for one axis from a cell size and offset (shared by auto and manual grids). */

/** Snaps an expected cut to a real boundary; `edge` is false when no boundary was found nearby. */
export type Snapper = (expected: number) => { pos: number; edge: boolean };

/** A border cut without a real edge is merged away if the merged cell stays below this size. */
const MERGE_LIMIT = 1.6;

/**
 * Comb positions o + k·s inside [0, length], rounded (and snapped to real boundaries when a snapper
 * is given). Partial border cells are kept only when at least half a cell wide. Always returns at
 * least [0, length].
 */
export function buildCuts(cell: number, offset: number, length: number, snap?: Snapper): number[] {
  const positions: number[] = [];
  const edges: boolean[] = [];
  const firstK = Math.ceil((-offset - 1e-9) / cell);
  for (let k = firstK; ; k++) {
    const expected = offset + k * cell;
    if (expected > length + 0.5) break;
    if (expected < -0.5) continue;
    let p = Math.round(expected);
    let edge = true;
    if (snap && p > 0 && p < length) ({ pos: p, edge } = snap(expected));
    p = Math.min(length, Math.max(0, p));
    if (positions.length === 0 || p > (positions[positions.length - 1] ?? -1)) {
      positions.push(p);
      edges.push(edge);
    }
  }
  if (snap) {
    // The first/last interior cut has no real boundary: the border sliver belongs to its neighbor.
    if (
      positions.length >= 2 &&
      (positions[0] ?? 0) > 0 &&
      !edges[0] &&
      (positions[1] ?? 0) <= MERGE_LIMIT * cell
    ) {
      positions.shift();
      edges.shift();
    }
    const n = positions.length;
    if (
      n >= 2 &&
      (positions[n - 1] ?? 0) < length &&
      !edges[n - 1] &&
      length - (positions[n - 2] ?? 0) <= MERGE_LIMIT * cell
    ) {
      positions.pop();
      edges.pop();
    }
  }
  if (positions.length === 0) return [0, length];
  const first = positions[0] ?? 0;
  if (first > 0 && first >= cell * 0.5) positions.unshift(0);
  const last = positions[positions.length - 1] ?? length;
  if (last < length && length - last >= cell * 0.5) positions.push(length);
  if (positions.length < 2) return [0, length];
  return positions;
}

export function nativeCuts(length: number): number[] {
  return Array.from({ length: length + 1 }, (_, i) => i);
}

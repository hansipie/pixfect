/**
 * Automatic pixel-grid detection (research.md R4, FR-003/FR-004).
 * Per axis: score candidate cell sizes/offsets by how much boundary energy sits on the comb
 * o + k·s versus half a cell away (which rejects 2× harmonics), prefer the smallest strong
 * candidate (rejects odd multiples), refine, then snap each cut to its local peak (drift).
 */
import { createOklabCache, deltaE } from '../color/oklab';
import { alphaAt, rgbAt, type RgbaImage } from '../image';
import type { GridDiagnostics, GridReason, PixelGrid } from '../types';
import { buildCuts, nativeCuts, type Snapper } from './cuts';
import { columnProfile, rowProfile } from './profiles';

export interface DetectOptions {
  /** Fix the cell size (used for image sets); only the offset is searched. */
  fixedCellWidth?: number;
  fixedCellHeight?: number;
}

interface AxisResult {
  cell: number;
  offset: number;
  cuts: number[];
  confidence: number;
  native: boolean;
  contrast: number;
  coverage: number;
}

/** What detectAxis measured, kept even when the axis is rejected. */
interface AxisProbe {
  contrast?: number;
  coverage?: number;
  rejected?: boolean;
}

const MIN_CELL = 1.5;
const MAX_CELL = 64;
const NATIVE_THRESHOLD = 0.35;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

class Axis {
  readonly n: number;
  readonly total: number;
  /** Cost charged for every comb line, so that 1/2-size combs (extra empty lines) lose. */
  readonly lineCost: number;

  readonly prof: Float64Array;

  constructor(raw: Float64Array) {
    this.n = raw.length - 1;
    // Remove the noise baseline (25th percentile of boundary strengths).
    const sorted = Array.from(raw.subarray(1, Math.max(1, this.n))).sort((a, b) => a - b);
    const baseline = sorted[Math.floor(sorted.length * 0.25)] ?? 0;
    const prof = new Float64Array(raw.length);
    for (let i = 1; i < this.n; i++) prof[i] = Math.max(0, (raw[i] ?? 0) - baseline);
    this.prof = prof;
    let t = 0;
    let nz = 0;
    for (let i = 1; i < this.n; i++) {
      const v = prof[i] ?? 0;
      t += v;
      if (v > 0) nz++;
    }
    this.total = t;
    this.lineCost = nz > 0 ? (0.3 * t) / nz : 0;
  }

  sample(i: number, r: number): number {
    if (i < 1 || i >= this.n) return -1;
    let m = this.prof[i] ?? 0;
    for (let j = 1; j <= r; j++) {
      if (i - j >= 1) m = Math.max(m, this.prof[i - j] ?? 0);
      if (i + j < this.n) m = Math.max(m, this.prof[i + j] ?? 0);
    }
    return m;
  }

  /**
   * score = Σ over comb lines of (on − half-cell − lineCost). True cell sizes collect all boundary
   * energy once; 2× sizes cancel against their half-cell samples; ½× sizes pay for empty lines;
   * 3× sizes only collect a third of the energy.
   */
  score(
    s: number,
    o: number,
    r: number,
  ): { on: number; mid: number; score: number; count: number } {
    let on = 0;
    let onN = 0;
    let mid = 0;
    let midN = 0;
    for (let p = o; p < this.n; p += s) {
      const a = this.sample(Math.round(p), r);
      if (a >= 0) {
        on += a;
        onN++;
      }
      const b = this.sample(Math.round(p + s / 2), r);
      if (b >= 0) {
        mid += b;
        midN++;
      }
    }
    if (onN < 3) return { on: 0, mid: 0, score: -Infinity, count: onN };
    const score = on - mid - this.lineCost * onN;
    return { on: on / onN, mid: midN ? mid / midN : 0, score, count: onN };
  }

  bestOffset(
    s: number,
    from: number,
    to: number,
    step: number,
    r: number,
  ): { o: number; score: number } {
    let best = { o: 0, score: -Infinity };
    for (let o = from; o < to; o += step) {
      const oo = ((o % s) + s) % s;
      const { score } = this.score(s, oo, r);
      if (score > best.score) best = { o: oo, score };
    }
    return best;
  }

  /** Moves an expected cut to the strongest nearby boundary, if there is a real one. */
  snapper(s: number, threshold: number): Snapper {
    const radius = Math.max(1, Math.round(s * 0.25));
    return (expected) => {
      const c = Math.round(expected);
      let best = c;
      let bestV = this.prof[c] ?? 0;
      for (let i = Math.max(1, c - radius); i <= Math.min(this.n - 1, c + radius); i++) {
        const v = this.prof[i] ?? 0;
        if (v > bestV || (v === bestV && Math.abs(i - expected) < Math.abs(best - expected))) {
          best = i;
          bestV = v;
        }
      }
      return bestV >= threshold && bestV > 0 ? { pos: best, edge: true } : { pos: c, edge: false };
    };
  }

  coverage(cuts: number[], s: number): { coverage: number; random: number } {
    const rc = s >= 3.5 ? 1 : 0;
    let covered = 0;
    for (const c of cuts)
      for (let i = c - rc; i <= c + rc; i++) if (i >= 1 && i < this.n) covered += this.prof[i] ?? 0;
    return {
      coverage: this.total > 0 ? covered / this.total : 0,
      random: Math.min(1, (2 * rc + 1) / s),
    };
  }
}

function coarseStep(s: number, n: number): number {
  return Math.min(0.05, Math.max(0.01, (0.3 * s * s) / Math.max(1, n)));
}

const windowFor = (s: number) => (s >= 6 ? 1 : 0);

function searchCell(axis: Axis, fixed: number | undefined): { s: number; o: number } | null {
  if (fixed !== undefined) {
    const { o } = axis.bestOffset(fixed, 0, fixed, 0.05, 0);
    return { s: fixed, o };
  }
  const maxS = Math.min(MAX_CELL, axis.n / 3);
  if (maxS < MIN_CELL || axis.total <= 0) return null;
  let chosen = { s: 0, o: 0, score: -Infinity };
  for (let s = MIN_CELL; s <= maxS; s += coarseStep(s, axis.n)) {
    const { o, score } = axis.bestOffset(s, 0, s, 0.5, windowFor(s));
    if (score > chosen.score) chosen = { s, o, score };
  }
  if (!(chosen.score > 0)) return null;
  // Refine size and offset around the winner with exact (unwindowed) sampling. Many (s, o) pairs
  // round to the same cut positions; the centre of that tie region is the best estimate.
  const step = coarseStep(chosen.s, axis.n);
  const evals: Array<{ s: number; o: number; score: number }> = [];
  for (let s = chosen.s - step; s <= chosen.s + step + 1e-9; s += 0.002) {
    if (s < MIN_CELL) continue;
    for (let o = chosen.o - 1; o < chosen.o + 1; o += 0.05)
      evals.push({ s, o, score: axis.score(s, o, 0).score });
  }
  const top = Math.max(...evals.map((e) => e.score));
  const ties = evals.filter((e) => e.score >= top - 1e-9);
  const s = ties.reduce((a, e) => a + e.s, 0) / ties.length;
  const o = ties.reduce((a, e) => a + e.o, 0) / ties.length;
  let off = ((o % s) + s) % s;
  if (s - off < 0.1) off = 0;
  return { s: Number(s.toFixed(3)), o: Number(off.toFixed(3)) };
}

function detectAxis(
  prof: Float64Array,
  fixed: number | undefined,
  probe: AxisProbe,
): AxisResult | null {
  const axis = new Axis(prof);
  const found = searchCell(axis, fixed);
  if (!found) return null;
  const { s, o } = found;
  const { on, mid } = axis.score(s, o, windowFor(s));
  const cuts = buildCuts(s, o, axis.n, axis.snapper(s, on * 0.35));
  const contrast = on > 0 ? (on - mid) / on : 0;
  const { coverage, random } = axis.coverage(cuts, s);
  const covNorm = random >= 1 ? 0 : (coverage - random) / (1 - random);
  const confidence = Math.min(clamp01((contrast - 0.2) / 0.5), clamp01((covNorm - 0.2) / 0.5));
  probe.contrast = contrast;
  probe.coverage = covNorm;
  if (fixed === undefined && confidence < NATIVE_THRESHOLD) {
    probe.rejected = true;
    return null;
  }
  return { cell: s, offset: o, cuts, confidence, native: false, contrast, coverage: covNorm };
}

/** Images with at most this many colors are "clean" (no compression noise). */
const CLEAN_MAX_COLORS = 256;
/** Under a real grid, a clean image has (almost) uniform cells. */
const MAX_OFF_MODE = 0.03;

const COUNT_COLORS_CAP = 4096;

/** Distinct colors (transparent counts as one), counting stops at COUNT_COLORS_CAP. */
function countColors(img: RgbaImage): number {
  const colors = new Set<number>();
  const n = img.width * img.height;
  for (let i = 0; i < n; i++) {
    colors.add(alphaAt(img, i) < 128 ? -1 : rgbAt(img, i));
    if (colors.size >= COUNT_COLORS_CAP) break;
  }
  return colors.size;
}

const r3 = (v: number) => Number(v.toFixed(3));

/** Fraction of pixels that differ from the most common color of their cell. */
function offModeFraction(img: RgbaImage, cutsX: number[], cutsY: number[]): number {
  const counts = new Map<number, number>();
  let off = 0;
  let total = 0;
  for (let cy = 0; cy + 1 < cutsY.length; cy++)
    for (let cx = 0; cx + 1 < cutsX.length; cx++) {
      counts.clear();
      let n = 0;
      for (let y = cutsY[cy] ?? 0; y < (cutsY[cy + 1] ?? 0); y++)
        for (let x = cutsX[cx] ?? 0; x < (cutsX[cx + 1] ?? 0); x++) {
          const i = y * img.width + x;
          const k = alphaAt(img, i) < 128 ? -1 : rgbAt(img, i);
          counts.set(k, (counts.get(k) ?? 0) + 1);
          n++;
        }
      off += n - Math.max(0, ...counts.values());
      total += n;
    }
  return total ? off / total : 0;
}

/**
 * In pixel art, neighboring cells that differ usually differ a lot (palette steps, outlines).
 * In a photo cut into blocks (e.g. JPEG 8×8 artifacts) neighbors differ only slightly.
 */
const MAX_CELL_SAMPLES = 4096;
const SAME_CELL_DELTA = 0.03;
const PHOTO_STEP_DELTA = 0.07;
const MIN_DIFFERING_PAIRS = 20;
const PHOTO_CONFIDENCE_CAP = 0.3;

function looksLikePhoto(img: RgbaImage, cutsX: number[], cutsY: number[]): boolean {
  const cw = cutsX.length - 1;
  const ch = cutsY.length - 1;
  const lab = createOklabCache();
  const center = (cx: number, cy: number) => {
    const x = Math.floor(((cutsX[cx] ?? 0) + (cutsX[cx + 1] ?? 0)) / 2);
    const y = Math.floor(((cutsY[cy] ?? 0) + (cutsY[cy + 1] ?? 0)) / 2);
    const i = y * img.width + x;
    return alphaAt(img, i) < 128 ? null : lab(rgbAt(img, i));
  };
  const stride = Math.max(1, Math.ceil((cw * ch) / MAX_CELL_SAMPLES));
  const steps: number[] = [];
  for (let c = 0; c < cw * ch; c += stride) {
    const cx = c % cw;
    const cy = Math.floor(c / cw);
    const here = center(cx, cy);
    if (!here) continue;
    for (const [nx, ny] of [
      [cx + 1, cy],
      [cx, cy + 1],
    ] as const) {
      if (nx >= cw || ny >= ch) continue;
      const there = center(nx, ny);
      if (!there) continue;
      const d = deltaE(here, there);
      if (d > SAME_CELL_DELTA) steps.push(d);
    }
  }
  if (steps.length < MIN_DIFFERING_PAIRS) return false;
  steps.sort((a, b) => a - b);
  return (steps[Math.floor(steps.length / 2)] ?? 0) < PHOTO_STEP_DELTA;
}

/** A term of the per-axis confidence below this is reported as a weakness (i.e. under ~0.45). */
const WEAK_TERM = 0.5;

export function detectGrid(img: RgbaImage, opts: DetectOptions = {}): PixelGrid {
  const probeX: AxisProbe = {};
  const probeY: AxisProbe = {};
  let x = detectAxis(columnProfile(img), opts.fixedCellWidth, probeX);
  let y = detectAxis(rowProfile(img), opts.fixedCellHeight, probeY);
  const colorCount = countColors(img);
  const fewColors = colorCount <= CLEAN_MAX_COLORS;
  const reasons: GridReason[] = [];
  const add = (r: GridReason) => {
    if (!reasons.includes(r)) reasons.push(r);
  };
  let offMode: number | undefined;
  // A cell size imposed by the caller (image sets) is trusted: only the offsets were searched.
  const forced = opts.fixedCellWidth !== undefined && opts.fixedCellHeight !== undefined;
  // Upscaled pixel art has a grid on both axes; a single periodic axis is a false positive.
  // For clean images the grid must also explain the pixels: cells have to be uniform.
  if (!x || !y) {
    add('no-grid-found');
    x = null;
    y = null;
  } else if (!forced && fewColors) {
    offMode = offModeFraction(img, x.cuts, y.cuts);
    if (offMode > MAX_OFF_MODE) {
      add('cells-not-uniform');
      x = null;
      y = null;
    }
  }
  if (x && y) {
    for (const a of [x, y]) {
      if (clamp01((a.contrast - 0.2) / 0.5) < WEAK_TERM) add('weak-contrast');
      if (clamp01((a.coverage - 0.2) / 0.5) < WEAK_TERM) add('weak-coverage');
    }
    if (looksLikePhoto(img, x.cuts, y.cuts)) {
      add('photo-like');
      x = { ...x, confidence: Math.min(x.confidence, PHOTO_CONFIDENCE_CAP) };
    }
  }
  const nativeFallback = !x || !y;
  if (nativeFallback && !fewColors) add('no-grid-too-many-colors');
  // Native fallback: confident when the image is clean pixel art, not when it is a photo.
  const nativeConf = fewColors ? 0.8 : 0.2;
  const ax: AxisResult = x ?? {
    cell: 1,
    offset: 0,
    cuts: nativeCuts(img.width),
    confidence: nativeConf,
    native: true,
    contrast: 0,
    coverage: 0,
  };
  const ay: AxisResult = y ?? {
    cell: 1,
    offset: 0,
    cuts: nativeCuts(img.height),
    confidence: nativeConf,
    native: true,
    contrast: 0,
    coverage: 0,
  };
  const diagnostics: GridDiagnostics = { reasons, colorCount, nativeFallback };
  const cx = probeX.contrast;
  const cy = probeY.contrast;
  if (cx !== undefined) diagnostics.contrastX = r3(cx);
  if (cy !== undefined) diagnostics.contrastY = r3(cy);
  if (probeX.coverage !== undefined) diagnostics.coverageX = r3(probeX.coverage);
  if (probeY.coverage !== undefined) diagnostics.coverageY = r3(probeY.coverage);
  if (offMode !== undefined) diagnostics.offModeFraction = r3(offMode);
  return {
    cellWidth: ax.cell,
    cellHeight: ay.cell,
    offsetX: ax.offset,
    offsetY: ay.offset,
    cutsX: ax.cuts,
    cutsY: ay.cuts,
    confidence: Number(Math.min(ax.confidence, ay.confidence).toFixed(3)),
    source: 'auto',
    logicalWidth: ax.cuts.length - 1,
    logicalHeight: ay.cuts.length - 1,
    diagnostics,
  };
}

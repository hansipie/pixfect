# Quickstart & Validation Guide

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Prerequisites

- Node.js 22 LTS or newer, npm 10+
- Linux: a desktop session (or `xvfb-run` for headless E2E)

## Setup

```bash
npm ci
npx install-electron  # downloads the Electron binary (npm install scripts are not run by default)
npm run fixtures      # generates the degraded benchmark set into tests/fixtures/generated
npm run samples       # (optional) regenerates tests/fixtures/samples
```

## Everyday commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Launch the app with hot reload |
| `npm run check` | Format check + lint + typecheck + unit/integration tests + coverage (CI gate) |
| `npm run test:e2e` | Playwright Electron E2E suite |
| `npm run bench` | Run SC-001/SC-002 benchmark, prints detection accuracy and pixel match |
| `npm run dist` | Build installers for the current OS |
| `npm run test:visual:update` | Refresh visual-regression baselines |
| `PIXFECT_PACKAGED=1 npx playwright test tests/e2e/packaged.spec.ts` | Smoke-test the packaged build |

## Validation scenarios

| # | Scenario | Steps | Expected |
|---|----------|-------|----------|
| V1 | US1 core cleanup | `npm run dev`; open `tests/fixtures/samples/ai-knight.png` | Header shows a grid size and ≥ 3 hearts; result is crisp; export at 1× gives one pixel per logical pixel ([core-api](./contracts/core-api.md) guarantee 2) |
| V2 | Upscaled export | Export ×8 | Every 8×8 block is one color (guarantee 3) |
| V3 | Clean input unchanged | Open `tests/fixtures/samples/clean-16x16.png` and `clean-16x16-x4.png` | Output identical to the 16×16 original (SC-004) |
| V4 | Manual tuning | Change CELL, OFFSET, COLORS to 8; pick PICO-8 | Preview updates in < 1 s; ≤ 8 colors; all in PICO-8 |
| V5 | Background | BACKGROUND: AUTO on `ai-slime-whitebg.jpg` | Background transparent, no semi-transparent pixels |
| V6 | Low confidence | Open `tests/fixtures/samples/photo.jpg` | ≤ 2 hearts + `LOW CONFIDENCE` hint |
| V7 | Rejections | Open an animated GIF / a 5000×5000 PNG / a `.txt` renamed `.png` | Arcade dialog with the matching message, app stays usable |
| V8 | Set (P3) | SET → select 5 frames → 16 colors → EXPORT | 5 files written, identical palettes |
| V9 | Offline | Disable network, repeat V1 | Works identically; no network requests in DevTools |
| V10 | Benchmark | `npm run bench` | Detection ≥ 90% (SC-001), pixel match ≥ 98% (SC-002) |

V1–V9 are automated in `tests/e2e` (E2E windows stay hidden; only the visual snapshots show the
window, without taking focus); V10 runs in CI on the generated fixture set.

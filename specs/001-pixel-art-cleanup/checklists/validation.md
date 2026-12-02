# Validation Record: Pixel-Perfect Cleanup of AI-Generated Pixel Art

**Date**: 2026-11-25 | **Platform**: Linux x64 (Fedora, Wayland session), Node 24.13, Electron 45.5.0
**Build**: v1.0.0 (`npm run build`), E2E windows hidden (`PIXFECT_E2E=1`)

## Quickstart scenarios (T091)

| # | Scenario | How it was run | Result |
|---|----------|----------------|--------|
| V1 | US1 core cleanup | `tests/e2e/us1-cleanup.spec.ts` › V1 | ✅ 32×32 detected, ≥ 3 hearts, export 32×32, > 98% of pixels match the ground truth |
| V2 | Upscaled export ×8 | `us1-cleanup.spec.ts` › V2 | ✅ 256×256, 0 non-uniform 8×8 blocks |
| V3 | Clean input unchanged | `us1-cleanup.spec.ts` › V3 | ✅ ×4 input exported byte-identical to the 16×16 original |
| V4 | Manual tuning | `us2-tuning.spec.ts` › V4 + manual grid/RESET | ✅ preset switch reflected in the UI well under 1 s (worker job: ~2 ms); all colors in PICO-8 |
| V5 | Background | `us2-tuning.spec.ts` › V5 + eyedropper | ✅ corner transparent, alpha ∈ {0, 255} |
| V6 | Low confidence | `us1-cleanup.spec.ts` › V6 | ✅ ≤ 2 hearts and LOW CONFIDENCE hint on `photo.jpg` |
| V7 | Rejections | `us1-cleanup.spec.ts` › V7 | ✅ animated GIF (with LOAD AS SET), 5000×5000 PNG and fake PNG rejected; app stays usable |
| V8 | Image set | `us3-set.spec.ts` › V8 | ✅ 5 files written, 24×24 each, ≤ 16 colors across the whole set |
| V9 | Offline | `us1-cleanup.spec.ts` › V9 + packaged smoke test | ✅ zero remote requests (main process also blocks them) |
| V10 | Benchmark | `npm run bench` | ✅ SC-001 detection **100.0%** (≥ 90%), SC-002 pixel match **99.79%** (≥ 98%) on 60 degraded cases |

Full E2E run: **18 passed, 1 skipped** (the packaged smoke test, run separately below).

## Other success criteria

| Criterion | Evidence | Result |
|-----------|----------|--------|
| SC-003 one color per logical pixel, palette-only | `tests/integration/pipeline*.test.ts`, V1/V2 | ✅ |
| SC-004 clean input unchanged | `pipeline.test.ts`, V3 | ✅ |
| SC-005 1024² first result ≤ 3 s, changes ≤ 1 s | `tests/bench/performance.test.ts` | ✅ 430 ms first result, 5 ms palette/background change, 92 ms manual grid (core, no instrumentation) |
| SC-006 / SC-007 usability | Requires sessions with real users | ⏳ not measurable by automated tests — to be run with testers |

## Quality gate

`npm run check`: format ✅, lint (0 warnings) ✅, typecheck ✅, **239 unit/integration tests** ✅,
coverage 92.0% lines / 89.4% statements (threshold 80%) ✅. Visual baselines: 3 screens ✅.

## Packaging (T092)

| Step | Result |
|------|--------|
| `npm run build` + `npx electron-builder --linux AppImage` | ✅ `dist/Pixfect-1.0.0.AppImage` (≈ 120 MB), custom icon, React bundled (no runtime deps) |
| Smoke test of the packaged app (`PIXFECT_PACKAGED=1 npx playwright test tests/e2e/packaged.spec.ts`, runs `dist/linux-unpacked/pixfect`) | ✅ opens, cleans `ai-knight.png` to 32×32, exports, zero network requests |
| Running the `.AppImage` file itself | ⚠️ not executed here (needs FUSE); the AppImage wraps the same `linux-unpacked` tree that was tested |
| deb, Windows (NSIS) and macOS (dmg) targets | ⚠️ configured in `electron-builder.yml` but not built on this machine (need their own OS/CI runners) |

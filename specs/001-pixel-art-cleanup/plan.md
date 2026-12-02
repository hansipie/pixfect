# Implementation Plan: Pixel-Perfect Cleanup of AI-Generated Pixel Art

**Branch**: `001-pixel-art-cleanup` | **Date**: 2026-11-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-pixel-art-cleanup/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Pixfect is an offline Electron desktop app (Windows/macOS/Linux) that turns AI-generated
"pixel-art-looking" images into true pixel art: it detects the hidden, possibly non-integer
and drifting pixel grid, rebuilds one solid color per logical pixel (mode, never average),
reduces colors to an automatic, preset, or imported palette in Oklab space, optionally removes
the background with binary alpha and stray pixels, and exports native-resolution and
integer-upscaled PNGs. Processing lives in a pure TypeScript core library run in a Web Worker;
the UI is React styled as a retro arcade CRT screen per the user's reference design, with
grid-detection confidence shown as hearts. Details: [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.x (strict) on Node.js 22 LTS; Electron current stable major (pinned)

**Primary Dependencies**: Electron, electron-vite, electron-builder, React 18; dev: Vitest,
Testing Library, Playwright, ESLint (typescript-eslint), Prettier. Font: Press Start 2P (OFL, bundled)

**Storage**: None for user images (in-memory only, FR-023); a small local JSON file for UI preferences

**Testing**: Vitest (unit/integration, Node + jsdom), golden-image benchmark fixtures,
Playwright `_electron` E2E, `@vitest/coverage-v8`

**Target Platform**: Desktop — Windows 10+, macOS 12+, Linux x64 (AppImage, deb); fully offline

**Project Type**: desktop-app (Electron: main + preload + renderer, with a framework-free core library)

**Performance Goals**: first result ≤ 3 s for 1024×1024 input; setting changes reflected ≤ 1 s
(SC-005); UI stays responsive (processing off the UI thread)

**Constraints**: offline, no network requests; input ≤ 4096×4096 and ≤ 50 MB; deterministic
output; binary alpha; Electron sandbox + context isolation

**Scale/Scope**: single user, one main window, 3 screens (title, workspace, dialogs),
~25 functional requirements, image sets of up to ~50 images

All former unknowns are resolved in [research.md](./research.md) (R1–R15).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status |
|-----------|------|--------|
| I. Readable, Consistent Code | Strict TS, ESLint zero warnings, Prettier, typed errors (`PixfectError`), no silent catches | ✅ PASS (R14) |
| II. Test-First (NON-NEGOTIABLE) | tasks.md will order tests before implementation; fixed seeds for k-means and fixture generation make tests deterministic | ✅ PASS (R6, R13) |
| III. Layered Test Suite | Pyramid: many core unit tests, integration tests on pipeline + IPC + palette formats + file-format handling, few E2E journeys; coverage ≥ 80% on changed code; unit suite < 60 s | ✅ PASS (R13) |
| IV. Modular Design | `core` has no framework/I/O imports (lint-enforced); I/O only in main/preload; `import/no-cycle`; each module testable alone | ✅ PASS (R3, R14) |
| V. Simplicity | No WASM, no native modules, no component library, no state-management library; each dependency justified in research.md | ✅ PASS |
| Quality Standards | Single `npm run check`; lockfile; reproducible build; `npm audit` in CI; SemVer + changelog; no secrets | ✅ PASS (`uv` rule N/A — no Python) |
| Workflow gates | CI blocks on format/lint/typecheck/tests/coverage/audit | ✅ PASS |

**Post-design re-check (after Phase 1)**: ✅ PASS. The contracts keep the core pure
([core-api.md](./contracts/core-api.md)), the only I/O boundary is the typed bridge
([ipc.md](./contracts/ipc.md)), and every guarantee in the core contract maps to a test.
No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-pixel-art-cleanup/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── core-api.md
│   ├── ipc.md
│   └── ui-design.md
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── core/                    # Pure TS, no DOM/Node/Electron/React imports
│   ├── color/               # Oklab conversion, ΔE, color types
│   ├── input/               # format sniffing, animation detection, validation
│   ├── grid/                # detectGrid (projection + periodicity + drift refinement)
│   ├── resample/            # cell mode/medoid sampling
│   ├── palette/             # auto palette (merge + k-means), mapping, parsers/serializers, presets
│   ├── cleanup/             # background removal, alpha binarization, stray pixels
│   ├── export/              # upscale, file naming
│   ├── pipeline.ts          # process() orchestration + stage cache
│   ├── set.ts               # processSet(): shared cell size + shared palette (US3)
│   └── errors.ts            # PixfectError
├── shared/                  # bridge.ts: typed window.pixfect contract shared by main/preload/renderer
├── main/                    # Electron main: window, dialogs, fs, clipboard, prefs, IPC handlers
├── preload/                 # contextBridge → window.pixfect (contracts/ipc.md)
└── renderer/
    ├── worker/              # Web Worker wrapping core pipeline, job ids/cancellation
    ├── app/                 # App shell, state (React hooks + reducer)
    ├── screens/             # TitleScreen, Workspace, Dialog
    ├── components/          # CrtFrame, MenuItem, ValueStepper, Hearts, PixelCanvas, PaletteSwatches
    ├── styles/              # tokens.css, global.css
    └── assets/              # Press Start 2P font, pixel SVG icons, preset palettes + licenses

tests/
├── helpers/                 # image builders, procedural sprites, Node PNG/JPEG codecs
├── unit/                    # mirrors src/core and renderer/components
├── integration/             # pipeline end-to-end on fixtures, IPC handlers, palette round-trips
├── e2e/                     # Playwright _electron journeys V1–V8 + visual snapshots
├── bench/                   # SC-001/SC-002 benchmark runner
└── fixtures/
    ├── samples/             # hand-picked inputs (self-made / freely licensed)
    ├── clean/               # clean reference sprites
    └── generated/           # degraded set (gitignored, built by `npm run fixtures`)

scripts/
├── make-fixtures.ts         # deterministic degradation (seeded)
├── make-samples.ts          # sample inputs for quickstart/E2E
└── make-icon.ts             # build/icon.png

docs/                        # screenshots produced by the visual E2E test
```

**Structure Decision**: Single Electron project with three runtime contexts
(`main`, `preload`, `renderer`) plus a framework-free `core` library. The core holds all
domain logic so it can be unit-tested in Node without Electron (Constitution IV); the
renderer worker is the only consumer that runs it in the app.

## Complexity Tracking

No constitution violations to justify.

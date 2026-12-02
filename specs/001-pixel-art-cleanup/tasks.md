---

description: "Task list for Pixel-Perfect Cleanup of AI-Generated Pixel Art"
---

# Tasks: Pixel-Perfect Cleanup of AI-Generated Pixel Art

**Input**: Design documents from `/specs/001-pixel-art-cleanup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (core-api.md, ipc.md, ui-design.md), quickstart.md

**Tests**: REQUIRED. Constitution Principle II (Test-First, NON-NEGOTIABLE) mandates that every
behavior change starts with a failing test. In each phase, test tasks come before the
implementation they cover and MUST be run and seen failing first.

**Organization**: Tasks are grouped by user story so each story can be implemented and tested
on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story the task belongs to (US1, US2, US3)
- Citations such as `data-model.md › PixelGrid.confidence` point to the canonical field
  constraints; implement and test exactly those rules.

## Path Conventions

Single Electron project at repository root (see plan.md › Project Structure): `src/core`,
`src/main`, `src/preload`, `src/renderer`, `tests/{unit,integration,e2e,bench,fixtures}`,
`scripts/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and quality tooling (research.md R1, R2, R13, R14)

- [X] T001 Initialize the npm project with electron-vite (React + TypeScript template), creating `package.json`, `electron.vite.config.ts`, and the `src/main`, `src/preload`, `src/renderer` entry points per plan.md › Project Structure
- [X] T002 Configure strict TypeScript project references for core/main/preload/renderer/tests in `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
- [X] T003 [P] Configure ESLint (typescript-eslint strict, react-hooks, `import/no-cycle`, `no-restricted-imports` forbidding `src/core` from importing electron/react/node/DOM-only modules or `src/{main,preload,renderer}`) in `eslint.config.js`
- [X] T004 [P] Configure Prettier in `.prettierrc` and `.prettierignore`
- [X] T005 [P] Configure Vitest with two projects (node for `tests/unit/core` + `tests/integration`, jsdom for `tests/unit/renderer`) and v8 coverage thresholds (80% lines) in `vitest.config.ts`
- [X] T006 [P] Configure Playwright for Electron (`_electron`, xvfb-friendly, snapshot dir) in `playwright.config.ts`
- [X] T007 Add npm scripts `dev`, `build`, `check` (format check + lint + typecheck + tests + coverage), `test`, `test:e2e`, `fixtures`, `bench`, `dist` in `package.json` (quickstart.md › Everyday commands)
- [X] T008 [P] Configure electron-builder targets (AppImage + deb, NSIS, dmg), app id and icon placeholders in `electron-builder.yml`
- [X] T009 [P] Add CI workflow running `npm ci`, `npm run check`, `npm audit --audit-level=high`, and `xvfb-run npm run test:e2e` in `.github/workflows/ci.yml`
- [X] T010 [P] Create `.gitignore` (node_modules, out, dist, coverage, `tests/fixtures/generated`), `CHANGELOG.md`, and `README.md` with the commands from quickstart.md

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core types, color math, input validation, secure Electron shell, worker plumbing,
and the arcade design system. Every user story depends on these.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Tests for Foundational (write first, must fail)

- [X] T011 [P] Unit tests for `RgbaImage` construction/validation (dimension bounds and data length per `data-model.md › RgbaImage.width`, `RgbaImage.height`, `RgbaImage.data`) in `tests/unit/core/image.test.ts`
- [X] T012 [P] Unit tests for `PixfectError` codes (`unsupported`, `animated`, `too-large`, `corrupt`, `invalid-parameter`) and user-presentable messages in `tests/unit/core/errors.test.ts`
- [X] T013 [P] Unit tests for sRGB↔Oklab conversion (known reference values, round-trip within 1/255) and ΔE_OK distance in `tests/unit/core/color/oklab.test.ts`
- [X] T014 [P] Unit tests for `sniffFormat` (PNG, JPEG, WebP, GIF signatures; APNG `acTL`, animated WebP `ANIM`, multi-frame GIF → `animated: true`) and `validateInput` (limits per `data-model.md › SourceImage.format`, `SourceImage.byteSize`, and `RgbaImage.width`/`height`) using byte fixtures in `tests/unit/core/input/sniff.test.ts`
- [X] T015 [P] Unit tests for `ProcessingSettings` defaults, range validation and `resetSettings()` per `data-model.md › ProcessingSettings` (all fields: `grid`, `paletteMode`, `paletteRef`, `maxColors`, `mergeThreshold`, `edgeMargin`, `background`, `backgroundTolerance`, `removeStrayPixels`, `exportScale`) in `tests/unit/core/settings.test.ts`
- [X] T016 [P] Integration tests for main-process IPC handlers (argument validation, 50 MB limit, extension filtering, `{ code, message }` errors, prefs read/write) with mocked `dialog`/`fs`/`clipboard` per contracts/ipc.md in `tests/integration/ipc-handlers.test.ts`
- [X] T017 [P] Component tests for `MenuItem` (◀ arrow on focus, Enter activates, arrow-key focus movement) and `ValueStepper` (`◀ value ▶`, Left/Right changes, clamps to min/max) per contracts/ui-design.md › Interaction rules in `tests/unit/renderer/components/menu.test.tsx`
- [X] T018 [P] Component tests for `Hearts` (`round(confidence × 5)` filled hearts, accessible label) and `CrtFrame` (renders bezel/screen layers, no glass reflection, `data-testid`s) in `tests/unit/renderer/components/crt.test.tsx`

### Implementation for Foundational

- [X] T019 [P] Implement `RgbaImage` type and `createImage`/`assertImage` helpers enforcing `data-model.md › RgbaImage.width`, `RgbaImage.height`, `RgbaImage.data` in `src/core/image.ts`
- [X] T020 [P] Implement `PixfectError` with typed codes and messages in `src/core/errors.ts`
- [X] T021 [P] Implement `Color` type (`data-model.md › Color` r/g/b 0–255), sRGB↔Oklab conversion and `deltaE` in `src/core/color/oklab.ts` and `src/core/color/types.ts`
- [X] T022 [P] Implement `sniffFormat` and `validateInput` (contracts/core-api.md › Input inspection; limits per `data-model.md › SourceImage.format`, `SourceImage.byteSize`) in `src/core/input/sniff.ts` and `src/core/input/validate.ts`
- [X] T023 [P] Implement `ProcessingSettings` type, `DEFAULT_SETTINGS`, `validateSettings`, `resetSettings` per `data-model.md › ProcessingSettings` in `src/core/settings.ts`
- [X] T024 Implement the `PixelGrid`, `Palette`, `ResultImage`, `SourceImage` type declarations (no logic) per data-model.md in `src/core/types.ts`, and the public barrel `src/core/index.ts`
- [X] T025 Implement the secure BrowserWindow (`contextIsolation`, `sandbox`, `nodeIntegration: false`, min size 1024×700, strict CSP with no remote origins, navigation/new-window blocked) in `src/main/window.ts` and `src/main/index.ts` (research.md R12)
- [X] T026 Implement IPC handlers `openImages`, `readDroppedFile`, `readClipboardImage`, `openPalette`, `saveFile`, `saveMany`, `getPrefs`, `setPrefs` with validation per contracts/ipc.md in `src/main/ipc.ts` and `src/main/prefs.ts`
- [X] T027 Expose the typed `window.pixfect` bridge via `contextBridge` and its shared type in `src/preload/index.ts` and `src/shared/bridge.ts`
- [X] T028 Implement the processing worker skeleton (message protocol with `jobId`, stale-job discard, buffer transfer) in `src/renderer/worker/protocol.ts` and `src/renderer/worker/processing.worker.ts`, and the renderer client `src/renderer/worker/client.ts`
- [X] T029 [P] Implement image decode/encode helpers (bytes → `RgbaImage` via `createImageBitmap` + OffscreenCanvas; `RgbaImage` → PNG bytes) in `src/renderer/app/imageCodec.ts`
- [X] T030 [P] Add design tokens and global styles (colors, `--font-pixel`, `--step`, `--radius-screen`, `image-rendering: pixelated`, reduced-motion rule) per contracts/ui-design.md › Design tokens in `src/renderer/styles/tokens.css` and `src/renderer/styles/global.css`
- [X] T031 [P] Bundle Press Start 2P font with its OFL license in `src/renderer/assets/fonts/` and pixel SVG icons (heart full/empty, arrow, folder, palette) in `src/renderer/assets/icons/`
- [X] T032 [P] Implement `CrtFrame` (bezel, rounded screen, grid lines) and `Hearts` components in `src/renderer/components/CrtFrame.tsx` and `src/renderer/components/Hearts.tsx`
- [X] T033 [P] Implement `MenuItem`, `MenuRow` (arrow-key focus management) and `ValueStepper` components in `src/renderer/components/MenuItem.tsx`, `src/renderer/components/MenuRow.tsx`, `src/renderer/components/ValueStepper.tsx`
- [X] T034 Implement the arcade `Dialog` screen (orange title, message, `OK◀` / `YES◀ NO` menu) in `src/renderer/screens/Dialog.tsx`
- [X] T035 Implement the app shell with state reducer (`idle → decoding → … → ready | error`, per data-model.md › Processing job state) and screen routing in `src/renderer/app/App.tsx` and `src/renderer/app/state.ts`

**Checkpoint**: `npm run check` is green; `npm run dev` opens an empty CRT-styled window.

---

## Phase 3: User Story 1 - One-click cleanup of a single image (Priority: P1) 🎯 MVP

**Goal**: Open an AI-generated image (file, drop, or paste), auto-detect the grid, rebuild one
color per logical pixel with an automatic palette and stray-pixel cleanup, preview side by side,
and export at native and integer-upscaled resolution.

**Independent Test**: Degrade a clean sprite (non-integer upscale, blur, JPEG), open it with
default settings, export at 1×; it matches the original (quickstart.md V1–V3, V10).

### Tests for User Story 1 (write first, must fail) ⚠️

- [X] T036 [P] [US1] Write the seeded fixture generator (non-integer upscale 4–12, Gaussian blur, JPEG q60–85, hue jitter; ≥ 50 cases with a JSON manifest of ground-truth grid) in `scripts/make-fixtures.ts`, plus clean reference sprites in `tests/fixtures/clean/`
- [X] T037 [P] [US1] Unit tests for `detectGrid`: exact integer grids, non-integer scales (e.g. 8.4), offsets, drift (8/9 alternation) producing correct `cutsX`/`cutsY`, harmonic rejection, and `confidence < 0.5` on non-periodic noise (contracts/core-api.md guarantee 5; fields per `data-model.md › PixelGrid.cellWidth`, `PixelGrid.cellHeight`, `PixelGrid.offsetX`, `PixelGrid.offsetY`, `PixelGrid.cutsX`, `PixelGrid.cutsY`, `PixelGrid.confidence`, `PixelGrid.logicalWidth`, `PixelGrid.logicalHeight`) in `tests/unit/core/grid/detectGrid.test.ts`
- [X] T038 [P] [US1] Unit tests for `resample`: output colors ⊆ source cell colors (guarantee 1), edge-margin skipping (`data-model.md › ProcessingSettings.edgeMargin`), mode vs medoid fallback, no blended shades at color boundaries in `tests/unit/core/resample/resample.test.ts`
- [X] T039 [P] [US1] Unit tests for `buildAutoPalette` (merge by `data-model.md › ProcessingSettings.mergeThreshold`, k-means cap per `data-model.md › Palette.maxColors`, deterministic with a fixed seed, no duplicates per `data-model.md › Palette.colors`, fewer distinct colors than max → keeps them) and `mapToPalette` (every RGB in palette) in `tests/unit/core/palette/auto.test.ts`
- [X] T040 [P] [US1] Unit tests for `binarizeAlpha` (alpha ∈ {0,255}) and `removeStrayPixels` (isolated pixel replaced by majority neighbor, 1-px lines preserved, `removed` count) in `tests/unit/core/cleanup/cleanup.test.ts`
- [X] T041 [P] [US1] Unit tests for `upscale` (guarantee 3; factor range per `data-model.md › ProcessingSettings.exportScale`) and export file naming (`<basename>-pixfect.png`, `<basename>-pixfect-x<N>.png`, `pasted-<n>` per `data-model.md › SourceImage.fileName`) in `tests/unit/core/export/export.test.ts`
- [X] T042 [US1] Integration tests for `process()` on fixtures: output satisfies `data-model.md › ResultImage.pixels` invariants (guarantee 2), clean native and integer-upscaled inputs return the original (guarantee 4, SC-004), stage cache reuses grid when only palette settings change in `tests/integration/pipeline.test.ts`
- [X] T043 [P] [US1] Benchmark runner computing detection accuracy (SC-001 ≥ 90%) and pixel match (SC-002 ≥ 98%) over `tests/fixtures/generated`, failing below thresholds, in `tests/bench/benchmark.test.ts`
- [X] T044 [P] [US1] Component tests for `PixelCanvas` (integer zoom, fit, pan, pixelated rendering) and `TitleScreen` (`PIXFECT` title, `DROP AN IMAGE TO START`, `OPEN◀ PASTE SET` menu) in `tests/unit/renderer/screens/title.test.tsx`
- [X] T045 [P] [US1] Component test for `Workspace` header (grid size, logical resolution, color count, hearts, `LOW CONFIDENCE - ADJUST GRID` hint at ≤ 2 hearts) and export menu in `tests/unit/renderer/screens/workspace-us1.test.tsx`
- [X] T046 [US1] E2E journeys V1 (open → auto → export 1×), V2 (export ×8), V3 (clean input unchanged), V6 (low confidence), V7 (animated/oversized/corrupt rejected with arcade dialog), V9 (no network requests) in `tests/e2e/us1-cleanup.spec.ts`

### Implementation for User Story 1

- [X] T047 [P] [US1] Implement projection profiles from Oklab difference maps in `src/core/grid/profiles.ts`
- [X] T048 [US1] Implement periodicity scoring over candidate cell sizes (2–64, 0.05 steps) and offsets with harmonic penalty, confidence margin, and drift refinement into `cutsX`/`cutsY`; return `PixelGrid` with `source: 'auto'` per `data-model.md › PixelGrid.source` in `src/core/grid/detectGrid.ts` (research.md R4)
- [X] T049 [P] [US1] Implement `resample` (edge margin, light quantization, mode with medoid fallback) in `src/core/resample/resample.ts` (research.md R5)
- [X] T050 [P] [US1] Implement weighted, seeded k-means++ in Oklab and near-color merging in `src/core/palette/kmeans.ts` and `src/core/palette/merge.ts`
- [X] T051 [US1] Implement `buildAutoPalette` (producing `data-model.md › Palette.id` `auto`, `Palette.kind` `auto`, `Palette.locked` false) and `mapToPalette` in `src/core/palette/auto.ts` and `src/core/palette/map.ts`
- [X] T052 [P] [US1] Implement `binarizeAlpha` and `removeStrayPixels` in `src/core/cleanup/alpha.ts` and `src/core/cleanup/stray.ts` (research.md R8)
- [X] T053 [P] [US1] Implement `upscale` (nearest only) and `exportFileName` in `src/core/export/upscale.ts` and `src/core/export/naming.ts`
- [X] T054 [US1] Implement `process()` orchestration with `StageCache` and stage invalidation (grid → resample onward; palette → quantize onward; cleanup only) in `src/core/pipeline.ts`
- [X] T055 [US1] Wire `process()` into the worker (decode result in, `ResultImage` + stats out, cancel stale `jobId`) in `src/renderer/worker/processing.worker.ts`
- [X] T056 [P] [US1] Implement `PixelCanvas` (canvas 2D, `imageSmoothingEnabled = false`, integer zoom 1×–32× + FIT, drag pan) in `src/renderer/components/PixelCanvas.tsx`
- [X] T057 [US1] Implement `TitleScreen` with OPEN (bridge `openImages`), PASTE (`readClipboardImage`), and window drag-and-drop (`readDroppedFile`), creating a `SourceImage` (`data-model.md › SourceImage.id`, `SourceImage.fileName`, `SourceImage.format`, `SourceImage.byteSize`), routing sniff/validation errors to `Dialog` in `src/renderer/screens/TitleScreen.tsx` and `src/renderer/app/loadImage.ts`
- [X] T058 [US1] Implement `Workspace` (header stats + hearts, ORIGINAL/RESULT canvases side by side, ZOOM stepper, COMPARE SIDE/FLIP toggle, palette swatches read-only, EXPORT 1× and EXPORT X◀N▶ via `saveFile`) in `src/renderer/screens/Workspace.tsx` and `src/renderer/components/PaletteSwatches.tsx`
- [X] T059 [US1] Generate fixtures and author sample inputs used by quickstart (`ai-knight.png`, `clean-16x16.png` + ×4, `photo.jpg`, animated GIF, oversized PNG, corrupt file) in `tests/fixtures/samples/`, with provenance/license notes in `tests/fixtures/samples/SOURCES.md`

**Checkpoint**: US1 fully functional; `npm run check`, `npm run bench`, and `tests/e2e/us1-cleanup.spec.ts` pass. MVP shippable.

---

## Phase 4: User Story 2 - Tune the result (Priority: P2)

**Goal**: Manual control with live preview: grid overlay, cell size/offset override, color
count, preset/imported palettes, background removal, palette export, reset.

**Independent Test**: Load an ambiguous image, override grid and colors, pick PICO-8, enable
background removal; preview and export reflect each change in < 1 s (quickstart.md V4, V5).

### Tests for User Story 2 (write first, must fail) ⚠️

- [X] T060 [P] [US2] Unit tests for palette parsers/serializers `.hex`, `.gpl`, `.png` (valid, malformed, duplicates removed, > 256 colors rejected per `data-model.md › Palette.colors`) and round-trip (guarantee 6) in `tests/unit/core/palette/io.test.ts`
- [X] T061 [P] [US2] Unit tests for preset palette loading (PICO-8, DB16, DB32, Endesga 32, Game Boy, 1-bit; `data-model.md › Palette.kind` `preset`, `Palette.locked` true, `Palette.id` `preset:<name>`) in `tests/unit/core/palette/presets.test.ts`
- [X] T062 [P] [US2] Unit tests for `removeBackground` auto (border-dominant color, flood fill keeps interior same-color pixels) and pick mode, tolerance per `data-model.md › ProcessingSettings.background` and `ProcessingSettings.backgroundTolerance` in `tests/unit/core/cleanup/background.test.ts`
- [X] T063 [P] [US2] Unit tests for manual grid override: building a `PixelGrid` from user cell size/offset with `source: 'manual'` and range checks per `data-model.md › PixelGrid.cellWidth`, `PixelGrid.cellHeight`, `PixelGrid.offsetX`, `PixelGrid.offsetY`, `PixelGrid.source` in `tests/unit/core/grid/manualGrid.test.ts`
- [X] T064 [US2] Integration tests for `process()` with preset/imported palettes (all output colors in palette), `maxColors` changes (`data-model.md › ProcessingSettings.maxColors`, `ProcessingSettings.paletteMode`, `ProcessingSettings.paletteRef`), background modes, and `resetSettings` restoring auto grid in `tests/integration/pipeline-settings.test.ts`
- [X] T065 [P] [US2] Component tests for the settings panel (CELL/OFFSET steppers, COLORS stepper 2–256, PALETTE menu, BACKGROUND OFF/AUTO/PICK, STRAY toggle, RESET), 100 ms debounce, and grid overlay toggle in `tests/unit/renderer/screens/settings.test.tsx`
- [X] T066 [US2] E2E journeys V4 (manual tuning updates < 1 s, PICO-8 mapping) and V5 (background auto, binary alpha), palette import/export, reset in `tests/e2e/us2-tuning.spec.ts`

### Implementation for User Story 2

- [X] T067 [P] [US2] Implement `parsePalette`/`serializePalette` for `.hex`, `.gpl`, `.png` (imported palettes get `data-model.md › Palette.id` `imported:<fileName>`) in `src/core/palette/io.ts`
- [X] T068 [P] [US2] Add preset palette data files with license notes and a typed loader in `src/core/palette/presets/` and `src/core/palette/presets.ts`
- [X] T069 [P] [US2] Implement `removeBackground` (auto border detection + flood fill; pick mode) in `src/core/cleanup/background.ts` (research.md R7)
- [X] T070 [P] [US2] Implement `manualGrid(cellWidth, cellHeight, offsetX, offsetY, imageSize)` in `src/core/grid/manualGrid.ts`
- [X] T071 [US2] Extend `process()` for `paletteMode` preset/imported, background stage, and manual grid; enforce `Palette.locked` (edits create an imported copy) in `src/core/pipeline.ts`
- [X] T072 [US2] Implement settings state actions (update, debounce 100 ms, reset) in `src/renderer/app/settingsState.ts`
- [X] T073 [US2] Implement `SettingsPanel` (CELL/OFFSET X/Y steppers, COLORS, PALETTE AUTO/presets/IMPORT via `openPalette`, BACKGROUND OFF/AUTO/PICK with eyedropper on the original canvas, STRAY CLEANUP, RESET, SAVE PALETTE via `saveFile`) in `src/renderer/screens/SettingsPanel.tsx`
- [X] T074 [US2] Implement the grid overlay layer (draws `cutsX`/`cutsY` over ORIGINAL at current zoom, GRID◀ ON/OFF) in `src/renderer/components/GridOverlay.tsx` and integrate in `src/renderer/screens/Workspace.tsx`
- [X] T075 [US2] Make palette swatches reflect the active palette and support editing a swatch color (creating an unlocked copy) in `src/renderer/components/PaletteSwatches.tsx`

**Checkpoint**: US1 and US2 both work independently; all tests green.

---

## Phase 5: User Story 3 - Consistent cleanup of a set of images (Priority: P3)

**Goal**: Process several images as a set sharing one grid cell size and one palette, edit the
shared palette, and export all at once.

**Independent Test**: Load 5 tinted images as a set, 16 colors, export; 5 files written with
identical palettes (quickstart.md V8).

### Tests for User Story 3 (write first, must fail) ⚠️

- [X] T076 [P] [US3] Unit tests for shared palette: `buildAutoPalette` over multiple images yields one palette applied to all (`data-model.md › ImageSet.sharedPalette`) in `tests/unit/core/palette/shared.test.ts`
- [X] T077 [P] [US3] Unit tests for `processSet()`: requires ≥ 2 members (`data-model.md › ImageSet.members`), shares cell size but detects offset per image (`data-model.md › ImageSet.sharedSettings`), editing a palette color updates every result in `tests/unit/core/set.test.ts`
- [X] T078 [P] [US3] Integration test for `saveMany` naming and no-overwrite numeric suffixes in `tests/integration/ipc-savemany.test.ts`
- [X] T079 [P] [US3] Component tests for the set strip (thumbnails, select active member, member count) and EXPORT ALL in `tests/unit/renderer/screens/set.test.tsx`
- [X] T080 [US3] E2E journey V8 (SET → 5 frames → 16 colors → EXPORT ALL → identical palettes) in `tests/e2e/us3-set.spec.ts`

### Implementation for User Story 3

- [X] T081 [US3] Implement `ImageSet` type and `processSet()` (shared cell size via median of member detections, per-member offset, shared palette, per-member results map per `data-model.md › ImageSet.results`) in `src/core/set.ts`
- [X] T082 [US3] Extend the worker protocol and client for set jobs in `src/renderer/worker/protocol.ts` and `src/renderer/worker/processing.worker.ts`
- [X] T083 [US3] Implement set state (members, active member, shared settings) in `src/renderer/app/setState.ts`
- [X] T084 [US3] Implement SET entry on `TitleScreen` (`openImages({ multi: true })`) and the `SetStrip` component, plus EXPORT ALL via `saveMany` in `src/renderer/screens/TitleScreen.tsx`, `src/renderer/components/SetStrip.tsx`, `src/renderer/screens/Workspace.tsx`
- [X] T085 [US3] Update the animated-file rejection dialog to offer `LOAD FRAMES AS A SET` (FR-025) in `src/renderer/app/loadImage.ts`

**Checkpoint**: All three stories work independently.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T086 [P] Visual regression snapshots of title, workspace, and dialog screens in `tests/e2e/visual.spec.ts`
- [X] T087 [P] Accessibility pass: contrast ≥ 7:1 for `--text` on `--screen`, focus never color-only, `prefers-reduced-motion` stops arrow blink, aria labels on canvases and hearts in `src/renderer/styles/global.css` and affected components
- [X] T088 Performance check for SC-005 (1024×1024 first result ≤ 3 s, setting change ≤ 1 s) as a timed test in `tests/bench/performance.test.ts` (runs with `npm run bench`, outside coverage instrumentation); optimize hot loops in `src/core/grid/` and `src/core/palette/` if needed
- [X] T089 [P] Add module header docs (responsibility + public interface) to every folder in `src/core/*/` and `src/renderer/*/` (Constitution › Quality Standards › Documentation)
- [X] T090 [P] Update `README.md` (features, screenshots, install) and `CHANGELOG.md` for v1.0.0
- [X] T091 Run all quickstart.md scenarios V1–V10 on Linux and record results in `specs/001-pixel-art-cleanup/checklists/validation.md`
- [X] T092 Build installers with `npm run dist` and smoke-test the Linux AppImage offline; record results in `specs/001-pixel-art-cleanup/checklists/validation.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup; blocks all stories.
- **US1 (Phase 3)**: depends on Foundational. MVP.
- **US2 (Phase 4)**: depends on Foundational; reuses `process()` and `Workspace` from US1
  (T054, T058), so in practice it starts after US1's pipeline exists. Its core tasks
  (T060–T063, T067–T070) can start right after Foundational.
- **US3 (Phase 5)**: depends on US1 pipeline (T054) and `saveMany` (T026); independent of US2.
- **Polish (Phase 6)**: after the desired stories are complete.

### Within Each User Story

- Tests first and failing → core algorithms → pipeline orchestration → worker wiring → UI → E2E green.
- Example US1 chain: T037 → T047 → T048 → T054 → T055 → T058 → T046.

### Story completion order

```text
Setup → Foundational → US1 (MVP) ─┬─▶ US2
                                  └─▶ US3
                       both ─▶ Polish
```

---

## Parallel Example: User Story 1

```bash
# All US1 unit tests together (different files):
T037 tests/unit/core/grid/detectGrid.test.ts
T038 tests/unit/core/resample/resample.test.ts
T039 tests/unit/core/palette/auto.test.ts
T040 tests/unit/core/cleanup/cleanup.test.ts
T041 tests/unit/core/export/export.test.ts

# Then independent core implementations together:
T047 src/core/grid/profiles.ts
T049 src/core/resample/resample.ts
T050 src/core/palette/kmeans.ts + merge.ts
T052 src/core/cleanup/alpha.ts + stray.ts
T053 src/core/export/upscale.ts + naming.ts
T056 src/renderer/components/PixelCanvas.tsx
```

## Parallel Example: User Story 2

```bash
T060 T061 T062 T063 T065   # tests in separate files
T067 T068 T069 T070        # parsers, presets, background, manual grid
```

## Parallel Example: User Story 3

```bash
T076 T077 T078 T079        # tests in separate files
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 Setup → Phase 2 Foundational.
2. Phase 3 (US1): tests red → implement → green; run `npm run bench` until SC-001/SC-002 pass.
3. **Stop and validate**: quickstart V1–V3, V6, V7, V9. Ship an internal build.

### Incremental Delivery

1. MVP (US1) → demo.
2. Add US2 (tuning) → validate V4, V5 → release.
3. Add US3 (sets) → validate V8 → release v1.0.0 after Polish.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks.
- Verify every test fails before implementing it (Constitution II).
- Keep `src/core` free of framework/I/O imports; lint enforces it (T003).
- Commit after each task or logical group; keep PRs under ~400 changed lines.
- Stop at any checkpoint to validate a story on its own.

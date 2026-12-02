# Research: Pixel-Perfect Cleanup of AI-Generated Pixel Art

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-11-25

Fixed inputs from the user: the app is built with **Electron** (desktop, offline, Windows/macOS/
Linux — spec FR-024), and the UI follows the provided **retro arcade "START / ARE YOU READY?"
screen** reference. Each section below records Decision / Rationale / Alternatives.

---

## R1. Language and build tooling

- **Decision**: TypeScript 5.x (strict) everywhere; Electron (current stable major at
  implementation time, pinned in the lockfile); build with **electron-vite** (Vite for main,
  preload, and renderer); package with **electron-builder** (AppImage + deb, NSIS, dmg).
- **Rationale**: One language across main/preload/renderer/core; strict types satisfy
  Constitution I. electron-vite gives fast HMR and separate bundles for the three Electron
  contexts with minimal config. electron-builder covers all three target OSes from one config.
- **Alternatives**: Electron Forge (heavier plugin system, Webpack by default); plain
  JavaScript (rejected — Constitution I requires strict type checking).

## R2. Renderer UI framework

- **Decision**: **React 18** with plain CSS Modules + CSS custom properties for design tokens.
  No component library.
- **Rationale**: The UI is small (one main screen, a few panels) but stateful (settings →
  live preview). React keeps state → view explicit and is easily testable with Testing
  Library. A component library would fight the custom arcade look; tokens in CSS variables
  implement the design system directly.
- **Alternatives**: Vanilla TS + DOM (more manual state wiring, harder to test); Svelte
  (fine, but React has broader tooling for Electron + Playwright); Tailwind (utility classes
  add little for a bespoke pixel UI).

## R3. Where image processing runs

- **Decision**: A **pure TypeScript core library** (`src/core`) that operates on raw RGBA
  buffers (`Uint8ClampedArray`, width, height) with no DOM/Node/Electron imports. In the
  app it runs in a **Web Worker** in the renderer; in tests it runs directly in Node.
  Image decoding/encoding happens at the edges (renderer: `createImageBitmap` + OffscreenCanvas
  for decode, PNG encode via canvas `toBlob`).
- **Rationale**: Constitution IV (domain logic independent of frameworks and I/O, testable
  without starting the app). The worker keeps the UI responsive (SC-005). Buffers are
  transferred, not copied.
- **Alternatives**: Processing in the Electron main process (blocks IPC, harder to stream
  previews); native modules like `sharp` (native builds per OS, unnecessary for ≤4096²
  images); WebAssembly (premature — revisit only if SC-005 is missed; would be recorded in
  Complexity Tracking).

## R4. Grid detection algorithm (FR-003, FR-004)

- **Decision**: Edge-projection + periodicity scoring:
  1. Convert to Oklab lightness+chroma; compute horizontal and vertical color-difference
     maps between adjacent source pixels.
  2. Project them into 1-D column/row profiles (sum of differences per column/row). Block
     boundaries of the AI "pixels" show up as peaks.
  3. For candidate cell sizes `s ∈ [2, 64]` in 0.05 px steps and offsets `o ∈ [0, s)`,
     score how much profile energy falls on the comb `o + k·s` (with ±0.5 px tolerance).
     Normalize to penalize harmonics (s/2, 2s).
  4. Pick best (s, o) independently for X and Y; confidence = margin between best score and
     runner-up / harmonics, mapped to 0–1.
  5. Refinement for drifting grids: snap each comb line to the nearest local profile peak
     within ±25% of `s`, yielding a list of actual cut positions (non-uniform cells).
- **Rationale**: Robust to non-integer scales and blur (peaks remain, just wider); handles
  drift via the local snap step; deterministic and fast (O(W·H) + O(candidates·W)).
- **Alternatives**: FFT/autocorrelation only (good for scale, weak on offset and drift);
  Hough lines (heavy, noisy on textured art); ML model (unneeded, non-deterministic, large).

## R5. Cell color selection (FR-005)

- **Decision**: For each cell, ignore a border margin (default 20% of cell size per side,
  min 0) to skip blurred edges, then take the **mode** of colors after a light quantization
  (merge within ΔE_OK < 0.02); fallback to the medoid if no clear mode. Never average.
- **Rationale**: Mode/medoid always yields a color actually present in the cell, which avoids
  creating new blended shades (spec acceptance US1-4).
- **Alternatives**: Mean (creates blended colors — rejected); center-pixel sampling (fragile
  with offset errors and noise).

## R6. Palette reduction and mapping (FR-007–FR-010)

- **Decision**: Color math in **Oklab**. Automatic palette: merge near-identical colors
  (ΔE_OK threshold, default 0.04) then, if above the requested max, **k-means in Oklab**
  seeded deterministically with k-means++ using a fixed seed, weighted by pixel counts. Map
  to user/predefined palettes by nearest Oklab distance. Shared set palette (FR-021) = k-means
  over the union of all images' cell colors.
- **Rationale**: Oklab is perceptually uniform and simple; fixed seeds keep tests
  deterministic (Constitution II).
- **Alternatives**: Median cut (fast but worse on small palettes); CIEDE2000 in Lab (more
  accurate but slower and more complex for marginal benefit).

## R7. Background removal and alpha (FR-011, FR-012)

- **Decision**: Auto mode: background color = most frequent color among border cells;
  flood-fill from border cells within ΔE_OK tolerance → transparent. Manual mode: user
  picks a color (eyedropper). Alpha is thresholded at 50% → 0 or 255.
- **Rationale**: Flood fill avoids erasing interior pixels that happen to share the
  background color.
- **Alternatives**: Global color key (erases interior details).

## R8. Stray-pixel cleanup (FR-013)

- **Decision**: On the logical-resolution image, a pixel is "stray" if all 8 neighbors differ
  from it and at most one neighbor shares its color class; it is replaced by the majority
  neighbor color. Pixels on a 1-pixel line (two opposite neighbors equal to it) are kept.
- **Rationale**: Simple, explainable rule matching the spec wording; preserves outlines.

## R9. Input formats, animation, limits (FR-001, FR-002, FR-025)

- **Decision**: Accept PNG, JPEG, WebP. Detect animation by header inspection before decoding
  (APNG `acTL` chunk, animated WebP `ANIM` chunk, GIF with >1 frame) and reject with the
  "load frames as a set" message. Reject > 4096×4096 or > 50 MB. Clipboard paste via Electron
  `clipboard.readImage()` exposed through preload.
- **Rationale**: Header sniffing is cheap and done in core (pure function over bytes).

## R10. Palette file formats (FR-009, FR-019)

- **Decision**: Support `.hex` (one `RRGGBB` per line, as in Lospec), `.gpl` (GIMP Palette),
  and palette image `.png` (1 px per color, or N×1 strip; unique colors in scan order).
  Bundled predefined palettes (free/public-domain): PICO-8, DB16, DB32, Endesga 32,
  Game Boy (4 greens), 1-bit black/white. License notes stored next to each file.
- **Alternatives**: `.ase` / `.pal` (JASC) — deferred; easy to add behind the same parser
  interface.

## R11. Preview rendering and responsiveness (FR-014–FR-016, SC-005)

- **Decision**: Canvas 2D with `imageSmoothingEnabled = false`; zoom in integer steps
  (1×–32×) plus fit-to-view; pan by drag. Settings changes are debounced (100 ms) and sent
  to the worker; stale jobs are cancelled by job id. Grid detection result is cached per
  image; only downstream stages re-run when only palette/cleanup settings change.
- **Rationale**: Stage caching makes palette tweaks well under the 1 s target.

## R12. Electron security model

- **Decision**: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, strict
  CSP (no remote origins), no `remote` module, all file system access in main via a small,
  typed IPC API exposed by preload (`window.pixfect`). No network requests at all; auto-update
  disabled in v1.
- **Rationale**: Electron security checklist; FR-023 (images never leave the device).

## R13. Testing stack (Constitution II, III)

- **Decision**:
  - **Vitest** for unit + integration tests of `src/core` (Node) and React components
    (jsdom + Testing Library).
  - **Golden-image fixtures**: a generator script degrades clean reference sprites (non-integer
    upscale 4–12, Gaussian blur, JPEG re-encode at q 60–85, slight hue jitter) with fixed
    seeds → benchmark set of ≥ 50 cases for SC-001/SC-002. Clean originals are freely
    licensed or self-authored.
  - **Playwright (`_electron`)** for E2E of critical journeys (open → auto process → export;
    adjust settings; set export).
  - Coverage via `@vitest/coverage-v8`, threshold 80% on changed lines, enforced in CI.
- **Rationale**: Fast pure unit tests on the core; a small E2E layer (testing pyramid).

## R14. Quality tooling (Constitution "Quality Standards")

- **Decision**: ESLint (typescript-eslint strict + react-hooks + `import/no-cycle`), Prettier,
  `tsc --noEmit` strict, `npm audit --audit-level=high` in CI. Single entry: `npm run check`
  (format check + lint + typecheck + tests + coverage). Lockfile: `package-lock.json`.
  Dependency boundaries enforced with ESLint `no-restricted-imports` (core cannot import
  from renderer/main/electron/react).
- **Note**: No Python in this project, so the `uv` rule does not apply; any helper scripts
  (fixture generation) are written in TypeScript and run with Node.

## R15. Visual design system (user-provided reference)

- **Decision**: Implement a **retro arcade CRT** theme derived from the reference screen (style
  only — the stock image itself is not shipped or reproduced):
  - Outer window = periwinkle CRT bezel with inner shading; content = dark plum "screen"
    with large rounded corners and subtle grid lines (the diagonal glass reflection was removed at the user's request).
  - Typography: a pixel font — **Press Start 2P** (SIL OFL, bundled locally for offline use)
    for headings/labels; uppercase UI copy.
  - Orange gradient for primary titles and the active selection; cream for secondary text.
  - Menu-style controls: options rendered as text items with a **◀ selection arrow** like
    `YES◀  NO`, fully keyboard-navigable (arrows + Enter, Esc to back).
  - The "HI-SCORE" header slot shows image stats (e.g., `GRID 8.4PX`, `64×64`, `16 COLORS`);
    the **row of hearts** shows grid-detection confidence (5 hearts = high, empty hearts = low)
    — mapping FR-004 to a native element of the design.
  - Empty state mirrors the reference: big `PIXFECT` title, `DROP AN IMAGE TO START`, menu
    `OPEN◀  PASTE`.
- Full tokens and screen layout in [contracts/ui-design.md](./contracts/ui-design.md).
- **Alternatives**: Neutral OS-native look (rejected — user requirement).

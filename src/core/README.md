# `src/core` — processing library

Pure TypeScript: no DOM, Node, Electron or React imports (enforced by ESLint). Runs in the
renderer's Web Worker in the app and directly in Node in tests. Public API: `index.ts`, contract in
`specs/001-pixel-art-cleanup/contracts/core-api.md`.

| Module | Responsibility | Public interface |
|--------|----------------|------------------|
| `image.ts` | `RgbaImage` value type and pixel helpers | `createImage`, `getPixel`, `setPixel` |
| `errors.ts` | Typed, user-presentable errors | `PixfectError`, `isPixfectError` |
| `settings.ts` | `ProcessingSettings` defaults and validation | `DEFAULT_SETTINGS`, `validateSettings`, `resetSettings` |
| `types.ts` | Entity types from data-model.md | `PixelGrid`, `Palette`, `ResultImage`, … |
| `color/` | sRGB ↔ Oklab, ΔE | `rgbToOklab`, `oklabToRgb`, `deltaE` |
| `input/` | Format sniffing, animation detection, limits | `sniffFormat`, `validateInput` |
| `grid/` | Automatic and manual pixel-grid detection | `detectGrid`, `manualGrid` |
| `resample/` | One dominant color per logical pixel | `resample`, `isCleanUpscale` |
| `palette/` | Auto palette, mapping, presets, palette files, edits | `buildAutoPalette`, `mapToPalette`, `getPreset`, `parsePalette`, `serializePalette`, `editPaletteColor` |
| `cleanup/` | Binary alpha, background removal, stray pixels | `binarizeAlpha`, `removeBackground`, `removeStrayPixels` |
| `export/` | Nearest-neighbor upscale and file names | `upscale`, `exportFileName` |
| `pipeline.ts` | Single-image orchestration with a stage cache | `process` |
| `audit.ts` | Tells pixel-perfect images from images to repair | `auditImage` |
| `set.ts` | Image sets sharing a cell size and a palette | `processSet` |

# Changelog

All notable changes to this project are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-07

### Added

- SCAN DIR on the title screen: lists the images to repair in a folder and its subfolders, with the
  reason (mixed colors, uneven pixels, semi-transparency). Select one to open it; CLOSE returns to
  the list. STOP ends a long scan early. No file is modified.
- `npm run scan -- <directory>` lists the PNG and JPEG images of a directory tree that should be
  repaired, with the reason.

### Changed

- Export, EXPORT ALL and SAVE PALETTE windows open in the folder of the opened image instead of the
  last folder used (still used for pasted images).
- The title screen menu is vertical, in the order OPEN, SCAN DIR, SET, PASTE; Up/Down move through
  it.

## [1.0.0] - 2026-11-25

### Added

- Automatic pixel-grid detection for AI-generated pixel art, including non-integer, offset and
  drifting grids, with a confidence score (hearts) and a low-confidence hint.
- Resampling to one dominant color per logical pixel; automatic palette (exact colors, noise
  merging, seeded k-means in Oklab); stray-pixel cleanup that keeps eyes, highlights and lines.
- Clean pixel-art input (native or integer-upscaled) is returned unchanged.
- Export at native resolution and integer upscales ×1–×32 (nearest neighbor only).
- Manual grid, color count, preset palettes, palette import/export (.hex/.gpl/.png), editable
  swatches, background removal (auto flood fill or eyedropper) with binary alpha, grid overlay,
  reset.
- Image sets with a shared cell size and palette, EXPORT ALL, and "load frames as a set" for
  animated files.
- Retro arcade CRT interface, keyboard navigation, reduced-motion support.
- Offline Electron shell: sandboxed renderer, strict CSP, all remote requests blocked.
